"use client";

interface LiquidationAlertProps {
  healthFactor: number;
  totalBorrowsUSD: number;
}

export function LiquidationAlert({
  healthFactor,
  totalBorrowsUSD,
}: LiquidationAlertProps) {
  if (totalBorrowsUSD === 0 || !isFinite(healthFactor) || healthFactor > 1.5) {
    return null;
  }

  const isLiquidatable = healthFactor < 1.0;
  const isAtRisk = healthFactor < 1.2;

  return (
    <div
      className={`rounded-lg border p-4 ${
        isLiquidatable
          ? "bg-red-500/10 border-red-500/30"
          : isAtRisk
            ? "bg-orange-500/10 border-orange-500/30"
            : "bg-yellow-500/10 border-yellow-500/30"
      }`}
    >
      <div className="flex items-start gap-3">
        <span className="text-2xl">
          {isLiquidatable ? "\u26A0\uFE0F" : isAtRisk ? "\u26A0" : "\u2139\uFE0F"}
        </span>
        <div>
          <h4
            className={`font-semibold text-sm ${
              isLiquidatable
                ? "text-red-500"
                : isAtRisk
                  ? "text-orange-500"
                  : "text-yellow-500"
            }`}
          >
            {isLiquidatable
              ? "Liquidation Risk - Immediate Action Required"
              : isAtRisk
                ? "Position At Risk"
                : "Low Health Factor Warning"}
          </h4>
          <p className="text-xs text-muted-foreground mt-1">
            {isLiquidatable
              ? "Your health factor is below 1.0. Your position can be liquidated at any time. Repay debt or add collateral immediately."
              : isAtRisk
                ? "Your health factor is approaching the liquidation threshold. Consider reducing your borrow or adding more collateral."
                : "Your health factor is moderate. A significant price drop could put your position at risk."}
          </p>
          <div className="flex gap-4 mt-2 text-xs">
            <span className="font-mono">
              HF: {healthFactor.toFixed(3)}
            </span>
            <span className="text-muted-foreground">
              AI Prediction: {isLiquidatable ? "High risk" : isAtRisk ? "Medium risk" : "Monitor"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
