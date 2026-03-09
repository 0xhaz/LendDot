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
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useMarkets } from "@/hooks/useMarkets";
import { usePositions } from "@/hooks/usePositions";
import { useCreditScore } from "@/hooks/useCreditScore";
import { HealthBar } from "@/components/health-bar";
import { CreditScoreBadge } from "@/components/credit-score-badge";
import { useAccount } from "wagmi";
import { toast } from "sonner";

export default function BorrowPage() {
  const { markets } = useMarkets();
  const {
    borrow,
    repay,
    positions,
    healthFactor,
    totalCollateralUSD,
    totalBorrowsUSD,
  } = usePositions();
  const creditScore = useCreditScore();
  const { isConnected } = useAccount();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [selectedAsset, setSelectedAsset] = useState("USDT");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"borrow" | "repay">("borrow");
  const [isPending, setIsPending] = useState(false);
  const market = markets.find((m) => m.symbol === selectedAsset);
  const position = positions.find((p) => p.symbol === selectedAsset);

  // Max borrow based on collateral and credit score LTV
  const maxBorrowUSD =
    totalCollateralUSD * (creditScore.adjustedLTV / 100) - totalBorrowsUSD;
  const maxBorrowAmount = market
    ? Math.max(0, maxBorrowUSD / (market.price || 1))
    : 0;

  const handleSubmit = async () => {
    const value = parseFloat(amount);
    if (!value || value <= 0 || !market) return;
    if (!isConnected) {
      toast.error("Connect your wallet first");
      return;
    }

    if (mode === "borrow" && value > maxBorrowAmount) {
      toast.error("Exceeds borrow capacity", {
        description: `Max available: ${maxBorrowAmount.toFixed(4)} ${selectedAsset}`,
      });
      return;
    }

    setIsPending(true);
    try {
      if (mode === "borrow") {
        await borrow(market.address, amount, selectedAsset);
      } else {
        await repay(market.address, amount, selectedAsset);
      }
      setAmount("");
    } catch (err: any) {
      toast.error("Transaction failed", {
        description: err?.shortMessage || err?.message || "Unknown error",
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Borrow</h1>
        <p className="text-muted-foreground mt-1">
          Borrow against your collateral with AI-optimized rates
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>
                {mode === "borrow" ? "Borrow Asset" : "Repay Debt"}
              </CardTitle>
              <CardDescription>
                {mode === "borrow"
                  ? "Borrow assets using your supplied collateral"
                  : "Repay your outstanding debt"}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex gap-2">
                <Button
                  variant={mode === "borrow" ? "default" : "outline"}
                  onClick={() => setMode("borrow")}
                  className="flex-1"
                >
                  Borrow
                </Button>
                <Button
                  variant={mode === "repay" ? "default" : "outline"}
                  onClick={() => setMode("repay")}
                  className="flex-1"
                >
                  Repay
                </Button>
              </div>

              <div>
                <label className="text-sm text-muted-foreground mb-1 block">
                  Select Asset
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {markets.map((m) => (
                    <Button
                      key={m.symbol}
                      variant={
                        selectedAsset === m.symbol ? "default" : "outline"
                      }
                      size="sm"
                      onClick={() => setSelectedAsset(m.symbol)}
                    >
                      {m.symbol}
                    </Button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm text-muted-foreground mb-1 block">
                  Amount
                </label>
                <Input
                  type="number"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
                {market && (
                  <div className="flex justify-between mt-1">
                    <p className="text-xs text-muted-foreground">
                      ≈ $
                      {((parseFloat(amount) || 0) * market.price).toFixed(2)}{" "}
                      USD
                    </p>
                    {mode === "borrow" && (
                      <button
                        className="text-xs text-blue-500 hover:underline"
                        onClick={() => setAmount(maxBorrowAmount.toFixed(4))}
                      >
                        Max: {maxBorrowAmount.toFixed(4)}
                      </button>
                    )}
                    {mode === "repay" &&
                      position &&
                      position.borrowAmount > 0 && (
                        <button
                          className="text-xs text-blue-500 hover:underline"
                          onClick={() =>
                            setAmount(position.borrowAmount.toFixed(4))
                          }
                        >
                          Max: {position.borrowAmount.toFixed(4)}
                        </button>
                      )}
                  </div>
                )}
              </div>

              <Button
                className="w-full"
                onClick={handleSubmit}
                disabled={
                  !amount ||
                  isPending ||
                  (mounted && !isConnected) ||
                  (mode === "borrow" &&
                    parseFloat(amount) > maxBorrowAmount)
                }
              >
                {isPending
                  ? "Processing..."
                  : mounted && !isConnected
                    ? "Connect Wallet"
                    : mode === "borrow"
                      ? `Borrow ${selectedAsset}`
                      : `Repay ${selectedAsset}`}
              </Button>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Borrow Info</CardTitle>
            </CardHeader>
            <CardContent>
              {market && (
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Borrow APY</span>
                    <span className="text-orange-500 font-mono">
                      {(market.borrowAPY * creditScore.rateModifier).toFixed(1)}
                      %
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Base Rate</span>
                    <span className="font-mono">
                      {market.borrowAPY.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Your Rate Modifier
                    </span>
                    <span className="font-mono">
                      {creditScore.rateModifier < 1
                        ? `${((1 - creditScore.rateModifier) * 100).toFixed(0)}% discount`
                        : creditScore.rateModifier > 1
                          ? `+${((creditScore.rateModifier - 1) * 100).toFixed(0)}% premium`
                          : "Standard"}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Max LTV</span>
                    <span className="font-mono">
                      {creditScore.adjustedLTV}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">
                      Available to Borrow
                    </span>
                    <span className="font-mono">
                      ${maxBorrowUSD > 0 ? maxBorrowUSD.toFixed(2) : "0.00"}
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Account Overview</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <HealthBar healthFactor={healthFactor} />
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Total Collateral
                  </span>
                  <span className="font-mono">
                    ${totalCollateralUSD.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Borrows</span>
                  <span className="font-mono">
                    ${totalBorrowsUSD.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">
                    Borrow Capacity
                  </span>
                  <span className="font-mono">
                    ${maxBorrowUSD > 0 ? maxBorrowUSD.toFixed(2) : "0.00"}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          <CreditScoreBadge score={creditScore} />

          {position && position.borrowAmount > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Active Borrow</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Borrowed</span>
                    <span className="font-mono">
                      {position.borrowAmount.toFixed(4)} {selectedAsset}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Value</span>
                    <span className="font-mono">
                      ${position.borrowValueUSD.toFixed(2)}
                    </span>
                  </div>
                  <Badge variant="destructive">Accruing interest</Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
