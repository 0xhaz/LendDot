"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useMarkets } from "@/hooks/useMarkets";
import { usePositions } from "@/hooks/usePositions";
import { useCreditScore } from "@/hooks/useCreditScore";
import { HealthBar } from "@/components/health-bar";
import { CreditScoreBadge } from "@/components/credit-score-badge";
import { LiquidationAlert } from "@/components/liquidation-alert";

export default function PortfolioPage() {
  const { markets } = useMarkets();
  const {
    positions,
    healthFactor,
    totalCollateralUSD,
    totalBorrowsUSD,
  } = usePositions();
  const creditScore = useCreditScore();

  const netWorthUSD = totalCollateralUSD - totalBorrowsUSD;
  const hasPositions = positions.length > 0;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Portfolio</h1>
        <p className="text-muted-foreground mt-1">
          Overview of your lending and borrowing positions
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">
              Net Worth
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              ${netWorthUSD.toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">
              Total Supplied
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-green-500">
              ${totalCollateralUSD.toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">
              Total Borrowed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono text-orange-500">
              ${totalBorrowsUSD.toFixed(2)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">
              Health Factor
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">
              {isFinite(healthFactor) ? healthFactor.toFixed(2) : "\u221E"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Liquidation Alert */}
      <LiquidationAlert healthFactor={healthFactor} totalBorrowsUSD={totalBorrowsUSD} />

      <div className="grid gap-6 md:grid-cols-2">
        {/* Health, Credit Score & Risk Analysis */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Health Status</CardTitle>
            </CardHeader>
            <CardContent>
              <HealthBar healthFactor={healthFactor} />
            </CardContent>
          </Card>

          <CreditScoreBadge score={creditScore} />

          {/* Risk Analysis */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Risk Analysis</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-muted-foreground">Borrow Capacity Used</span>
                  <span className="font-mono">
                    {totalCollateralUSD > 0
                      ? ((totalBorrowsUSD / (totalCollateralUSD * (creditScore.adjustedLTV / 100))) * 100).toFixed(1)
                      : "0.0"}%
                  </span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      totalCollateralUSD > 0 &&
                      (totalBorrowsUSD / (totalCollateralUSD * (creditScore.adjustedLTV / 100))) > 0.8
                        ? "bg-red-500"
                        : totalCollateralUSD > 0 &&
                          (totalBorrowsUSD / (totalCollateralUSD * (creditScore.adjustedLTV / 100))) > 0.5
                          ? "bg-yellow-500"
                          : "bg-green-500"
                    }`}
                    style={{
                      width: `${Math.min(
                        100,
                        totalCollateralUSD > 0
                          ? (totalBorrowsUSD / (totalCollateralUSD * (creditScore.adjustedLTV / 100))) * 100
                          : 0
                      )}%`,
                    }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-muted-foreground text-xs">Max Borrow Power</div>
                  <div className="font-mono font-medium mt-1">
                    ${(totalCollateralUSD * (creditScore.adjustedLTV / 100)).toFixed(2)}
                  </div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-muted-foreground text-xs">Available to Borrow</div>
                  <div className="font-mono font-medium mt-1 text-green-500">
                    ${Math.max(0, totalCollateralUSD * (creditScore.adjustedLTV / 100) - totalBorrowsUSD).toFixed(2)}
                  </div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-muted-foreground text-xs">Liquidation At</div>
                  <div className="font-mono font-medium mt-1 text-red-500">
                    HF &lt; 1.00
                  </div>
                </div>
                <div className="bg-muted/50 rounded-lg p-3">
                  <div className="text-muted-foreground text-xs">Safety Buffer</div>
                  <div className="font-mono font-medium mt-1">
                    {isFinite(healthFactor) ? ((healthFactor - 1) * 100).toFixed(0) : "---"}%
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Position Details */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Supply Positions</CardTitle>
            </CardHeader>
            <CardContent>
              {!hasPositions ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No active supply positions. Go to Lend to get started.
                </p>
              ) : (
                <div className="space-y-3">
                  {positions
                    .filter((p) => p.depositAmount > 0)
                    .map((p) => {
                      const market = markets.find((m) => m.symbol === p.symbol);
                      return (
                        <div
                          key={p.symbol}
                          className="flex items-center justify-between text-sm border-b pb-2 last:border-0"
                        >
                          <div>
                            <div className="font-medium">{p.symbol}</div>
                            <div className="text-xs text-muted-foreground">
                              {market
                                ? `${market.supplyAPY.toFixed(1)}% APY`
                                : ""}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono">
                              {p.depositAmount.toFixed(4)}
                            </div>
                            <div className="text-xs text-muted-foreground font-mono">
                              ${p.depositValueUSD.toFixed(2)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Borrow Positions</CardTitle>
            </CardHeader>
            <CardContent>
              {positions.filter((p) => p.borrowAmount > 0).length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  No active borrows.
                </p>
              ) : (
                <div className="space-y-3">
                  {positions
                    .filter((p) => p.borrowAmount > 0)
                    .map((p) => {
                      const market = markets.find((m) => m.symbol === p.symbol);
                      return (
                        <div
                          key={p.symbol}
                          className="flex items-center justify-between text-sm border-b pb-2 last:border-0"
                        >
                          <div>
                            <div className="font-medium">{p.symbol}</div>
                            <div className="text-xs text-muted-foreground">
                              {market
                                ? `${(market.borrowAPY * creditScore.rateModifier).toFixed(1)}% APY`
                                : ""}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="font-mono">
                              {p.borrowAmount.toFixed(4)}
                            </div>
                            <div className="text-xs text-muted-foreground font-mono">
                              ${p.borrowValueUSD.toFixed(2)}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </div>
              )}
            </CardContent>
          </Card>

        </div>
      </div>

      {/* Market Rates Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Current Market Rates</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-muted-foreground">
                  <th className="text-left py-2 font-medium">Asset</th>
                  <th className="text-right py-2 font-medium">Price</th>
                  <th className="text-right py-2 font-medium">Supply APY</th>
                  <th className="text-right py-2 font-medium">Borrow APY</th>
                  <th className="text-right py-2 font-medium">Your Borrow Rate</th>
                  <th className="text-right py-2 font-medium">Utilization</th>
                </tr>
              </thead>
              <tbody>
                {markets.map((m) => (
                  <tr key={m.symbol} className="border-b last:border-0">
                    <td className="py-2 font-medium">{m.symbol}</td>
                    <td className="py-2 text-right font-mono">
                      ${m.price.toLocaleString()}
                    </td>
                    <td className="py-2 text-right font-mono text-green-500">
                      {m.supplyAPY.toFixed(1)}%
                    </td>
                    <td className="py-2 text-right font-mono text-orange-500">
                      {m.borrowAPY.toFixed(1)}%
                    </td>
                    <td className="py-2 text-right font-mono">
                      {(m.borrowAPY * creditScore.rateModifier).toFixed(1)}%
                    </td>
                    <td className="py-2 text-right font-mono">
                      {m.utilization.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
