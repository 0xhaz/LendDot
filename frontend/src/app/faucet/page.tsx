"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ADDRESSES, ERC20_ABI } from "@/config/contracts";
import { SUPPORTED_MARKETS } from "@/config/markets";
import { useAccount, useWriteContract, useReadContracts } from "wagmi";
import { parseUnits, formatUnits, parseGwei } from "viem";
import { getTransactionReceipt } from "wagmi/actions";
import { config } from "@/config/wagmi";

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
      if (e instanceof Error && e.message === "Transaction reverted on-chain") throw e;
    }
    await new Promise((r) => setTimeout(r, 2_000));
  }
  return null;
}
import { toast } from "sonner";

const MINT_AMOUNT = parseUnits("10000", 18); // 10,000 tokens per click

export default function FaucetPage() {
  const { address, isConnected } = useAccount();
  const { writeContractAsync } = useWriteContract();
  const [pending, setPending] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const tokens = SUPPORTED_MARKETS.map((m) => ({
    symbol: m.symbol,
    name: m.name,
    address: m.address,
  }));

  // Read balances for connected user
  const { data: balances, refetch } = useReadContracts({
    contracts: tokens.map((t) => ({
      address: t.address,
      abi: ERC20_ABI,
      functionName: "balanceOf",
      args: [address!],
    })),
    query: { enabled: !!address },
  });

  const handleMint = async (symbol: string, tokenAddress: `0x${string}`) => {
    if (!address) return;
    setPending(symbol);
    try {
      const hash = await writeContractAsync({
        address: tokenAddress,
        abi: ERC20_ABI,
        functionName: "mint",
        args: [address, MINT_AMOUNT],
        type: "legacy",
        gas: BigInt(500_000),
        gasPrice: parseGwei("1100"),
      } as any);
      toast.info(`Minting 10,000 ${symbol}...`);
      await waitForTx(hash);
      toast.success(`Received 10,000 ${symbol}!`);
      setTimeout(() => refetch(), 3_000);
      setTimeout(() => refetch(), 6_000);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Mint failed";
      toast.error(msg.length > 80 ? msg.slice(0, 80) + "..." : msg);
    } finally {
      setPending(null);
    }
  };

  return (
    <div className="container mx-auto px-4 py-8 max-w-2xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Faucet</h1>
        <p className="text-muted-foreground mt-1">
          Mint test tokens to use on LendDot. Each click gives you 10,000
          tokens.
        </p>
      </div>

      {mounted && !isConnected ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            Connect your wallet to use the faucet.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {tokens.map((token, i) => {
            const bal = balances?.[i]?.result as bigint | undefined;
            return (
              <Card key={token.symbol}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">{token.symbol}</CardTitle>
                      <CardDescription>{token.name}</CardDescription>
                    </div>
                    <Button
                      onClick={() => handleMint(token.symbol, token.address)}
                      disabled={pending !== null}
                    >
                      {pending === token.symbol
                        ? "Minting..."
                        : `Mint 10,000 ${token.symbol}`}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="pt-0">
                  <div className="text-sm text-muted-foreground">
                    Your balance:{" "}
                    <span className="font-mono text-foreground">
                      {bal !== undefined
                        ? Number(formatUnits(bal, 18)).toLocaleString(
                            undefined,
                            { maximumFractionDigits: 2 }
                          )
                        : "—"}
                    </span>{" "}
                    {token.symbol}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
