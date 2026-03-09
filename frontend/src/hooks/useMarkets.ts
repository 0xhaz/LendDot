"use client";

import { useMemo } from "react";
import { useReadContracts } from "wagmi";
import { formatUnits } from "viem";
import { ADDRESSES, LENDING_POOL_ABI, ORACLE_ABI } from "@/config/contracts";
import {
  SUPPORTED_MARKETS,
  computeBorrowAPY,
  computeSupplyAPY,
} from "@/config/markets";

export interface MarketData {
  symbol: string;
  name: string;
  address: `0x${string}`;
  price: number;
  supplyAPY: number;
  borrowAPY: number;
  totalSupplyUSD: number;
  totalBorrowsUSD: number;
  utilization: number;
  ltv: number;
  liquidationThreshold: number;
}

export function useMarkets() {
  // Build multicall: for each market, read getMarketData + getPrice
  const contracts = useMemo(
    () =>
      SUPPORTED_MARKETS.flatMap((m) => [
        {
          address: ADDRESSES.lendingPool,
          abi: LENDING_POOL_ABI,
          functionName: "getMarketData" as const,
          args: [m.address] as const,
        },
        {
          address: ADDRESSES.oracle,
          abi: ORACLE_ABI,
          functionName: "getPrice" as const,
          args: [m.address] as const,
        },
      ]),
    []
  );

  const { data, isLoading, isError } = useReadContracts({
    contracts,
    query: { refetchInterval: 30_000, staleTime: 0, gcTime: 0 },
  });

  const markets: MarketData[] = useMemo(() => {
    return SUPPORTED_MARKETS.map((m, i) => {
      const marketDataResult = data?.[i * 2];
      const priceResult = data?.[i * 2 + 1];

      // Default values if contract reads haven't returned yet
      let totalSupply = 0;
      let totalBorrows = 0;
      let price = 0;

      if (marketDataResult?.status === "success" && marketDataResult.result) {
        const [supply, borrows] = marketDataResult.result as [
          bigint,
          bigint,
          bigint,
          bigint,
          `0x${string}`,
        ];
        totalSupply = parseFloat(formatUnits(supply, 18));
        totalBorrows = parseFloat(formatUnits(borrows, 18));
      }

      if (priceResult?.status === "success" && priceResult.result) {
        price = parseFloat(formatUnits(priceResult.result as bigint, 18));
      }

      const utilization =
        totalSupply > 0 ? totalBorrows / totalSupply : 0;
      const borrowAPY = computeBorrowAPY(m.symbol, utilization);
      const supplyAPY = computeSupplyAPY(borrowAPY, utilization);

      return {
        symbol: m.symbol,
        name: m.name,
        address: m.address,
        price,
        supplyAPY,
        borrowAPY,
        totalSupplyUSD: totalSupply * price,
        totalBorrowsUSD: totalBorrows * price,
        utilization: utilization * 100,
        ltv: m.ltv,
        liquidationThreshold: m.liquidationThreshold,
      };
    });
  }, [data]);

  const totalTVL = markets.reduce((sum, m) => sum + m.totalSupplyUSD, 0);
  const totalBorrows = markets.reduce(
    (sum, m) => sum + m.totalBorrowsUSD,
    0
  );

  return { markets, totalTVL, totalBorrows, isLoading, isError };
}
