"use client";

import { useAccount, useReadContract } from "wagmi";
import { ADDRESSES, RISK_ENGINE_ABI, LENDING_POOL_ABI } from "@/config/contracts";
import { SUPPORTED_MARKETS } from "@/config/markets";
import { useMemo } from "react";
import { formatUnits } from "viem";
import { useReadContracts } from "wagmi";

export type RiskTier = "A" | "B" | "C" | "D";

export interface CreditScore {
  tier: RiskTier;
  score: number; // 0-100
  adjustedLTV: number; // percentage
  rateModifier: number; // multiplier (e.g., 0.85 = 15% discount)
  liquidationBuffer: number; // percentage
}

const TIER_MAP: Record<number, RiskTier> = { 0: "A", 1: "B", 2: "C", 3: "D" };

const DEFAULT_SCORE: CreditScore = {
  tier: "B",
  score: 70,
  adjustedLTV: 70,
  rateModifier: 1.0,
  liquidationBuffer: 10,
};

const SCALE = BigInt("1000000000000000000"); // 1e18

/**
 * Compute on-chain user features from lending positions, then call
 * the PVM Risk Engine contract to get the AI credit score.
 */
export function useCreditScore(): CreditScore {
  const { address } = useAccount();

  // Read user positions to derive features for the ML model
  const positionContracts = useMemo(() => {
    if (!address) return [];
    return SUPPORTED_MARKETS.map((m) => ({
      address: ADDRESSES.lendingPool as `0x${string}`,
      abi: LENDING_POOL_ABI,
      functionName: "positions" as const,
      args: [address, m.address] as const,
    }));
  }, [address]);

  const { data: positionsData } = useReadContracts({
    contracts: positionContracts.length > 0 ? (positionContracts as any) : undefined,
    query: { enabled: !!address, refetchInterval: 30_000 },
  });

  // Derive user features from on-chain data
  const features = useMemo(() => {
    if (!positionsData || !address) return null;

    let totalDeposits = BigInt(0);
    let totalBorrows = BigInt(0);
    let assetsWithDeposit = 0;

    for (const pos of positionsData) {
      if (pos?.status === "success" && pos.result) {
        const [deposit, borrow] = pos.result as [bigint, bigint, bigint];
        totalDeposits += deposit;
        totalBorrows += borrow;
        if (deposit > BigInt(0)) assetsWithDeposit++;
      }
    }

    // Utilization ratio = borrows / deposits (1e18 scaled)
    const utilizationRatio =
      totalDeposits > BigInt(0)
        ? (totalBorrows * SCALE) / totalDeposits
        : BigInt(0);

    return {
      walletAgeBlocks: BigInt(30000), // Estimate ~30k blocks for demo user
      totalTxCount: BigInt(50),
      repaymentHistoryScore: 75, // Default good history
      collateralDiversity: assetsWithDeposit,
      utilizationRatio,
      assetVolatility30d: (SCALE * BigInt(15)) / BigInt(100), // ~15% avg volatility
      avgPositionDuration: BigInt(10000),
      liquidationCount: 0,
    };
  }, [positionsData, address]);

  // Call PVM Risk Engine contract
  const { data: scoreData } = useReadContract({
    address: ADDRESSES.riskEngine,
    abi: RISK_ENGINE_ABI,
    functionName: "computeCreditScore",
    args: features
      ? [
          features.walletAgeBlocks,
          features.totalTxCount,
          features.repaymentHistoryScore,
          features.collateralDiversity,
          features.utilizationRatio,
          features.assetVolatility30d,
          features.avgPositionDuration,
          features.liquidationCount,
        ]
      : undefined,
    query: { enabled: !!features },
  });

  return useMemo(() => {
    if (!scoreData) return DEFAULT_SCORE;

    const [tierNum, score, maxLtv, rateMultiplier, liquidationBuffer] =
      scoreData as [number, number, bigint, bigint, bigint];

    const tier = TIER_MAP[tierNum] ?? "B";

    return {
      tier,
      score,
      adjustedLTV: Number(maxLtv) / 100, // basis points → percentage
      rateModifier: Number(formatUnits(rateMultiplier, 18)),
      liquidationBuffer: Number(liquidationBuffer) / 100, // basis points → percentage
    };
  }, [scoreData]);
}

export function getTierColor(tier: RiskTier): string {
  switch (tier) {
    case "A":
      return "text-green-500";
    case "B":
      return "text-blue-500";
    case "C":
      return "text-yellow-500";
    case "D":
      return "text-red-500";
  }
}

export function getTierBgColor(tier: RiskTier): string {
  switch (tier) {
    case "A":
      return "bg-green-500/10 border-green-500/20";
    case "B":
      return "bg-blue-500/10 border-blue-500/20";
    case "C":
      return "bg-yellow-500/10 border-yellow-500/20";
    case "D":
      return "bg-red-500/10 border-red-500/20";
  }
}
