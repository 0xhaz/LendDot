"use client";

import { type CreditScore, getTierColor, getTierBgColor } from "@/hooks/useCreditScore";

interface CreditScoreBadgeProps {
  score: CreditScore;
  compact?: boolean;
}

export function CreditScoreBadge({ score, compact }: CreditScoreBadgeProps) {
  const tierColor = getTierColor(score.tier);
  const bgColor = getTierBgColor(score.tier);

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-bold ${bgColor} ${tierColor}`}
      >
        Tier {score.tier}
      </span>
    );
  }

  return (
    <div className={`rounded-lg border p-4 ${bgColor}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm text-muted-foreground">AI Credit Score</span>
        <span className={`text-2xl font-bold ${tierColor}`}>
          Tier {score.tier}
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm">
        <div>
          <div className="text-muted-foreground">Score</div>
          <div className="font-mono font-semibold">{score.score}/100</div>
        </div>
        <div>
          <div className="text-muted-foreground">Adjusted LTV</div>
          <div className="font-mono font-semibold">{score.adjustedLTV}%</div>
        </div>
        <div>
          <div className="text-muted-foreground">Rate Modifier</div>
          <div className="font-mono font-semibold">
            {score.rateModifier < 1
              ? `${((1 - score.rateModifier) * 100).toFixed(0)}% discount`
              : score.rateModifier > 1
                ? `${((score.rateModifier - 1) * 100).toFixed(0)}% premium`
                : "Standard"}
          </div>
        </div>
        <div>
          <div className="text-muted-foreground">Liq. Buffer</div>
          <div className="font-mono font-semibold">
            {score.liquidationBuffer}%
          </div>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Scored by PVM AI Risk Engine (on-chain ML inference)
      </p>
    </div>
  );
}
