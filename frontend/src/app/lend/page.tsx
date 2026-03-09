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
import { useAccount } from "wagmi";
import { toast } from "sonner";

export default function LendPage() {
  const { markets } = useMarkets();
  const { deposit, withdraw, positions } = usePositions();
  const { isConnected } = useAccount();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [selectedAsset, setSelectedAsset] = useState("DOT");
  const [amount, setAmount] = useState("");
  const [mode, setMode] = useState<"supply" | "withdraw">("supply");
  const [isPending, setIsPending] = useState(false);
  const market = markets.find((m) => m.symbol === selectedAsset);
  const position = positions.find((p) => p.symbol === selectedAsset);

  const handleSubmit = async () => {
    if (!amount || parseFloat(amount) <= 0 || !market) return;
    if (!isConnected) {
      toast.error("Connect your wallet first");
      return;
    }

    setIsPending(true);
    try {
      if (mode === "supply") {
        await deposit(market.address, amount, selectedAsset);
      } else {
        await withdraw(market.address, amount, selectedAsset);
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
        <h1 className="text-3xl font-bold tracking-tight">Lend</h1>
        <p className="text-muted-foreground mt-1">
          Supply assets to earn interest
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>
              {mode === "supply" ? "Supply Asset" : "Withdraw Asset"}
            </CardTitle>
            <CardDescription>
              {mode === "supply"
                ? "Deposit assets to the lending pool and earn yield"
                : "Withdraw your supplied assets"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button
                variant={mode === "supply" ? "default" : "outline"}
                onClick={() => setMode("supply")}
                className="flex-1"
              >
                Supply
              </Button>
              <Button
                variant={mode === "withdraw" ? "default" : "outline"}
                onClick={() => setMode("withdraw")}
                className="flex-1"
              >
                Withdraw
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
                <p className="text-xs text-muted-foreground mt-1">
                  ≈ ${((parseFloat(amount) || 0) * market.price).toFixed(2)} USD
                </p>
              )}
            </div>

            <Button
              className="w-full"
              onClick={handleSubmit}
              disabled={!amount || isPending || (mounted && !isConnected)}
            >
              {isPending
                ? "Processing..."
                : mounted && !isConnected
                  ? "Connect Wallet"
                  : mode === "supply"
                    ? `Supply ${selectedAsset}`
                    : `Withdraw ${selectedAsset}`}
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Market Info</CardTitle>
            </CardHeader>
            <CardContent>
              {market && (
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Supply APY</span>
                    <span className="text-green-500 font-mono">
                      {market.supplyAPY.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Price</span>
                    <span className="font-mono">
                      ${market.price.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Utilization</span>
                    <span className="font-mono">{market.utilization.toFixed(1)}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">LTV</span>
                    <span className="font-mono">{market.ltv}%</span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {position && position.depositAmount > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Your Position</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Supplied</span>
                    <span className="font-mono">
                      {position.depositAmount.toFixed(4)} {selectedAsset}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Value</span>
                    <span className="font-mono">
                      ${position.depositValueUSD.toFixed(2)}
                    </span>
                  </div>
                  <Badge variant="secondary">Earning yield</Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
