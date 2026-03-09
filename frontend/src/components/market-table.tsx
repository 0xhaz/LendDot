"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { type MarketData } from "@/hooks/useMarkets";

function formatUSD(value: number): string {
  if (value >= 1_000_000) return `$${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1_000) return `$${(value / 1_000).toFixed(1)}K`;
  return `$${value.toFixed(2)}`;
}

interface MarketTableProps {
  markets: MarketData[];
  showActions?: boolean;
}

export function MarketTable({ markets, showActions }: MarketTableProps) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b text-muted-foreground">
            <th className="pb-3 text-left font-medium">Asset</th>
            <th className="pb-3 text-right font-medium">Price</th>
            <th className="pb-3 text-right font-medium">Supply APY</th>
            <th className="pb-3 text-right font-medium">Borrow APY</th>
            <th className="pb-3 text-right font-medium">Total Supply</th>
            <th className="pb-3 text-right font-medium">Total Borrows</th>
            <th className="pb-3 text-right font-medium">Utilization</th>
            {showActions && (
              <th className="pb-3 text-right font-medium">Actions</th>
            )}
          </tr>
        </thead>
        <tbody>
          {markets.map((market) => (
            <tr key={market.symbol} className="border-b last:border-0">
              <td className="py-4">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-muted text-xs font-bold">
                    {market.symbol.slice(0, 2)}
                  </div>
                  <div>
                    <div className="font-medium">{market.symbol}</div>
                    <div className="text-xs text-muted-foreground">
                      {market.name}
                    </div>
                  </div>
                </div>
              </td>
              <td className="py-4 text-right font-mono">
                ${market.price.toLocaleString()}
              </td>
              <td className="py-4 text-right text-green-500 font-mono">
                {market.supplyAPY.toFixed(1)}%
              </td>
              <td className="py-4 text-right text-orange-500 font-mono">
                {market.borrowAPY.toFixed(1)}%
              </td>
              <td className="py-4 text-right">
                {formatUSD(market.totalSupplyUSD)}
              </td>
              <td className="py-4 text-right">
                {formatUSD(market.totalBorrowsUSD)}
              </td>
              <td className="py-4 text-right">{market.utilization.toFixed(1)}%</td>
              {showActions && (
                <td className="py-4 text-right">
                  <div className="flex gap-2 justify-end">
                    <Button size="sm" asChild>
                      <Link href="/lend">Supply</Link>
                    </Button>
                    <Button size="sm" variant="outline" asChild>
                      <Link href="/borrow">Borrow</Link>
                    </Button>
                  </div>
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
