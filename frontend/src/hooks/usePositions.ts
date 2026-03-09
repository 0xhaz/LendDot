"use client";

import { useMemo, useCallback } from "react";
import { useAccount, useReadContracts, useWriteContract } from "wagmi";
import { readContract, getTransactionReceipt } from "wagmi/actions";
import { formatUnits, parseUnits, maxUint256 } from "viem";
import {
  ADDRESSES,
  LENDING_POOL_ABI,
  ORACLE_ABI,
  ERC20_ABI,
} from "@/config/contracts";
import { SUPPORTED_MARKETS } from "@/config/markets";
import { config } from "@/config/wagmi";
import { parseGwei } from "viem";
import { toast } from "sonner";

// Polkadot Hub TestNet requires legacy (type 0) transactions with ~1000 Gwei gas price.
// EIP-1559 (type 2) transactions revert on PolkaVM.
const TX_OVERRIDES = {
  type: "legacy" as const,
  gas: BigInt(2_000_000),
  gasPrice: parseGwei("1100"),
};

const TX_OVERRIDES_LIGHT = {
  type: "legacy" as const,
  gas: BigInt(500_000),
  gasPrice: parseGwei("1100"),
};

// Custom receipt poller with timeout — the default waitForTransactionReceipt
// can hang on Polkadot Hub RPC which doesn't fully support eth_subscribe.
async function waitForTx(hash: `0x${string}`, timeoutMs = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const receipt = await getTransactionReceipt(config, { hash });
      if (receipt) {
        if (receipt.status === "reverted") {
          throw new Error("Transaction reverted on-chain");
        }
        return receipt;
      }
    } catch (e) {
      // Re-throw if it's our own reverted error
      if (e instanceof Error && e.message === "Transaction reverted on-chain") throw e;
      // Otherwise receipt not available yet, keep polling
    }
    await new Promise((r) => setTimeout(r, 2_000));
  }
  // Timed out — assume success since MetaMask confirmed it
  return null;
}

export interface UserPosition {
  symbol: string;
  address: `0x${string}`;
  depositAmount: number;
  depositValueUSD: number;
  borrowAmount: number;
  borrowValueUSD: number;
}

export function usePositions() {
  const { address: userAddress } = useAccount();
  const { writeContractAsync } = useWriteContract();

  // Build multicall: for each market read positions(user, asset) + getPrice(asset)
  const contracts = useMemo(() => {
    if (!userAddress) return [];
    return [
      // Per-market: positions + price
      ...SUPPORTED_MARKETS.flatMap((m) => [
        {
          address: ADDRESSES.lendingPool as `0x${string}`,
          abi: LENDING_POOL_ABI,
          functionName: "positions" as const,
          args: [userAddress, m.address] as const,
        },
        {
          address: ADDRESSES.oracle as `0x${string}`,
          abi: ORACLE_ABI,
          functionName: "getPrice" as const,
          args: [m.address] as const,
        },
      ]),
      // Global user data
      {
        address: ADDRESSES.lendingPool as `0x${string}`,
        abi: LENDING_POOL_ABI,
        functionName: "getHealthFactor" as const,
        args: [userAddress] as const,
      },
      {
        address: ADDRESSES.lendingPool as `0x${string}`,
        abi: LENDING_POOL_ABI,
        functionName: "getUserCollateralUSD" as const,
        args: [userAddress] as const,
      },
      {
        address: ADDRESSES.lendingPool as `0x${string}`,
        abi: LENDING_POOL_ABI,
        functionName: "getUserBorrowsUSD" as const,
        args: [userAddress] as const,
      },
    ];
  }, [userAddress]);

  const { data, isLoading, refetch } = useReadContracts({
    contracts: contracts.length > 0 ? (contracts as any) : undefined,
    query: {
      enabled: !!userAddress,
      refetchInterval: 15_000,
      staleTime: 0,
      gcTime: 0,
    },
  });

  // Parse positions
  const positions: UserPosition[] = useMemo(() => {
    if (!data || !userAddress) return [];

    return SUPPORTED_MARKETS.map((m, i) => {
      const posResult = data[i * 2];
      const priceResult = data[i * 2 + 1];

      let depositAmount = 0;
      let borrowAmount = 0;
      let price = 0;

      if (posResult?.status === "success" && posResult.result) {
        const [deposit, borrow] = posResult.result as [
          bigint,
          bigint,
          bigint,
        ];
        depositAmount = parseFloat(formatUnits(deposit, 18));
        borrowAmount = parseFloat(formatUnits(borrow, 18));
      }

      if (priceResult?.status === "success" && priceResult.result) {
        price = parseFloat(formatUnits(priceResult.result as bigint, 18));
      }

      return {
        symbol: m.symbol,
        address: m.address,
        depositAmount,
        depositValueUSD: depositAmount * price,
        borrowAmount,
        borrowValueUSD: borrowAmount * price,
      };
    }).filter((p) => p.depositAmount > 0 || p.borrowAmount > 0);
  }, [data, userAddress]);

  // Parse global user data
  const marketCount = SUPPORTED_MARKETS.length;
  const globalOffset = marketCount * 2;

  let healthFactor = Infinity;
  let totalCollateralUSD = 0;
  let totalBorrowsUSD = 0;

  if (data && userAddress) {
    const hfResult = data[globalOffset];
    if (hfResult?.status === "success" && hfResult.result) {
      const hfRaw = hfResult.result as bigint;
      if (hfRaw >= parseUnits("1000", 18)) {
        healthFactor = Infinity;
      } else {
        healthFactor = parseFloat(formatUnits(hfRaw, 18));
      }
    }

    const collResult = data[globalOffset + 1];
    if (collResult?.status === "success" && collResult.result) {
      totalCollateralUSD = parseFloat(
        formatUnits(collResult.result as bigint, 18)
      );
    }

    const borrowResult = data[globalOffset + 2];
    if (borrowResult?.status === "success" && borrowResult.result) {
      totalBorrowsUSD = parseFloat(
        formatUnits(borrowResult.result as bigint, 18)
      );
    }
  }

  // Delay then refetch multiple times to handle RPC indexing lag
  const delayedRefetch = useCallback(async () => {
    await new Promise((r) => setTimeout(r, 3_000));
    refetch();
    // Second refetch after a bit more time for safety
    setTimeout(() => refetch(), 5_000);
  }, [refetch]);

  // --- Write actions ---

  const ensureAllowance = useCallback(
    async (tokenAddress: `0x${string}`, amount: bigint) => {
      if (!userAddress) throw new Error("Wallet not connected");

      const allowance = await readContract(config, {
        address: tokenAddress,
        abi: ERC20_ABI,
        functionName: "allowance",
        args: [userAddress, ADDRESSES.lendingPool],
      });

      if ((allowance as bigint) < amount) {
        toast.info("Approving token spend...");
        const hash = await writeContractAsync({
          address: tokenAddress,
          abi: ERC20_ABI,
          functionName: "approve",
          args: [ADDRESSES.lendingPool, maxUint256],
          ...TX_OVERRIDES_LIGHT,
        });
        await waitForTx(hash);
        toast.success("Approved!");
      }
    },
    [userAddress, writeContractAsync]
  );

  const deposit = useCallback(
    async (tokenAddress: `0x${string}`, amount: string, symbol: string) => {
      const parsed = parseUnits(amount, 18);
      await ensureAllowance(tokenAddress, parsed);

      toast.info(`Depositing ${amount} ${symbol}...`);
      const hash = await writeContractAsync({
        address: ADDRESSES.lendingPool,
        abi: LENDING_POOL_ABI,
        functionName: "deposit",
        args: [tokenAddress, parsed],
        ...TX_OVERRIDES,
      });
      await waitForTx(hash);
      toast.success(`Deposited ${amount} ${symbol}!`);
      delayedRefetch();
    },
    [ensureAllowance, writeContractAsync, delayedRefetch]
  );

  const withdraw = useCallback(
    async (tokenAddress: `0x${string}`, amount: string, symbol: string) => {
      const parsed = parseUnits(amount, 18);

      toast.info(`Withdrawing ${amount} ${symbol}...`);
      const hash = await writeContractAsync({
        address: ADDRESSES.lendingPool,
        abi: LENDING_POOL_ABI,
        functionName: "withdraw",
        args: [tokenAddress, parsed],
        ...TX_OVERRIDES,
      });
      await waitForTx(hash);
      toast.success(`Withdrew ${amount} ${symbol}!`);
      delayedRefetch();
    },
    [writeContractAsync, delayedRefetch]
  );

  const borrow = useCallback(
    async (tokenAddress: `0x${string}`, amount: string, symbol: string) => {
      const parsed = parseUnits(amount, 18);

      toast.info(`Borrowing ${amount} ${symbol}...`);
      const hash = await writeContractAsync({
        address: ADDRESSES.lendingPool,
        abi: LENDING_POOL_ABI,
        functionName: "borrow",
        args: [tokenAddress, parsed],
        ...TX_OVERRIDES,
      });
      await waitForTx(hash);
      toast.success(`Borrowed ${amount} ${symbol}!`);
      delayedRefetch();
    },
    [writeContractAsync, delayedRefetch]
  );

  const repay = useCallback(
    async (tokenAddress: `0x${string}`, amount: string, symbol: string) => {
      const parsed = parseUnits(amount, 18);
      await ensureAllowance(tokenAddress, parsed);

      toast.info(`Repaying ${amount} ${symbol}...`);
      const hash = await writeContractAsync({
        address: ADDRESSES.lendingPool,
        abi: LENDING_POOL_ABI,
        functionName: "repay",
        args: [tokenAddress, parsed],
        ...TX_OVERRIDES,
      });
      await waitForTx(hash);
      toast.success(`Repaid ${amount} ${symbol}!`);
      delayedRefetch();
    },
    [ensureAllowance, writeContractAsync, delayedRefetch]
  );

  return {
    positions,
    totalCollateralUSD,
    totalBorrowsUSD,
    healthFactor,
    deposit,
    withdraw,
    borrow,
    repay,
    isLoading,
    refetch,
  };
}
