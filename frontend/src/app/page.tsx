"use client";

import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MarketTable } from "@/components/market-table";
import { useMarkets } from "@/hooks/useMarkets";

function formatUSD(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toFixed(2)}`;
}

export default function Dashboard() {
  const { markets, totalTVL, totalBorrows } = useMarkets();

  return (
    <div className="space-y-10">
      {/* Hero Section */}
      <div className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-background via-background to-primary/5 p-8 md:p-12">
        <div className="relative z-10 max-w-2xl">
          <Badge variant="secondary" className="mb-4">
            Built on Polkadot Hub
          </Badge>
          <h1 className="text-4xl md:text-5xl font-bold tracking-tight mb-4">
            AI-Powered Lending
            <span className="text-primary"> on Polkadot</span>
          </h1>
          <p className="text-lg text-muted-foreground mb-6 leading-relaxed">
            The first lending protocol with on-chain AI risk scoring. Supply assets to earn yield,
            borrow with personalized rates based on your AI credit tier, and get real-time
            risk assessments powered by PVM machine learning.
          </p>
          <div className="flex gap-3">
            <Button asChild size="lg">
              <Link href="/lend">Start Lending</Link>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <Link href="/advisor">AI Advisor</Link>
            </Button>
          </div>
        </div>
        {/* Decorative grid */}
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:32px_32px]" />
      </div>

      {/* Protocol Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Value Locked</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{formatUSD(totalTVL)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Borrows</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold font-mono">{formatUSD(totalBorrows)}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Active Markets</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{markets.length}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>AI Risk Engine</CardDescription>
          </CardHeader>
          <CardContent>
            <Badge variant="default">PVM Active</Badge>
          </CardContent>
        </Card>
      </div>

      {/* Key Features */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">On-Chain AI Credit Scoring</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Gradient-boosted decision tree running on PVM (RISC-V). Classifies users into risk
            tiers (A/B/C/D) for personalized LTV and interest rates.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Predictive Liquidation</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Linear regression on price trends projects future health factors. Identifies at-risk
            positions before they breach the threshold.
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dynamic Risk Parameters</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            LTV and rates auto-adjust based on market regime (bull/bear/sideways) and real-time
            volatility. Anomaly detection guards against flash loan attacks.
          </CardContent>
        </Card>
      </div>

      {/* Markets Table */}
      <Card>
        <CardHeader>
          <CardTitle>Markets</CardTitle>
          <CardDescription>
            Supported assets with real-time rates powered by AI risk scoring
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MarketTable markets={markets} showActions />
        </CardContent>
      </Card>
    </div>
  );
}
