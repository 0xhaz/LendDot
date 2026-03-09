import { ADDRESSES } from "./contracts";

export interface MarketConfig {
  symbol: string;
  name: string;
  address: `0x${string}`;
  icon: string;
  decimals: number;
  ltv: number;
  liquidationThreshold: number;
}

export const SUPPORTED_MARKETS: MarketConfig[] = [
  {
    symbol: "DOT",
    name: "Polkadot",
    address: ADDRESSES.tokens.DOT,
    icon: "DOT",
    decimals: 18,
    ltv: 65,
    liquidationThreshold: 75,
  },
  {
    symbol: "USDT",
    name: "Tether USD",
    address: ADDRESSES.tokens.USDT,
    icon: "USDT",
    decimals: 18,
    ltv: 80,
    liquidationThreshold: 85,
  },
  {
    symbol: "USDC",
    name: "USD Coin",
    address: ADDRESSES.tokens.USDC,
    icon: "USDC",
    decimals: 18,
    ltv: 80,
    liquidationThreshold: 85,
  },
  {
    symbol: "WETH",
    name: "Wrapped Ether",
    address: ADDRESSES.tokens.WETH,
    icon: "WETH",
    decimals: 18,
    ltv: 70,
    liquidationThreshold: 80,
  },
];

// Rate model parameters per asset type (from deploy script)
// Used for client-side APY calculation
export const RATE_MODEL_PARAMS: Record<
  string,
  {
    baseRate: number;
    slope1: number;
    slope2: number;
    optimalUtilization: number;
  }
> = {
  DOT: {
    baseRate: 0.02,
    slope1: 0.04,
    slope2: 0.75,
    optimalUtilization: 0.8,
  },
  USDT: {
    baseRate: 0.01,
    slope1: 0.03,
    slope2: 0.6,
    optimalUtilization: 0.9,
  },
  USDC: {
    baseRate: 0.01,
    slope1: 0.03,
    slope2: 0.6,
    optimalUtilization: 0.9,
  },
  WETH: {
    baseRate: 0.02,
    slope1: 0.05,
    slope2: 0.8,
    optimalUtilization: 0.8,
  },
};

// Compute borrow APY from utilization using dual-slope model
export function computeBorrowAPY(symbol: string, utilization: number): number {
  const params = RATE_MODEL_PARAMS[symbol];
  if (!params) return 0;

  if (utilization <= params.optimalUtilization) {
    return (
      (params.baseRate +
        (utilization / params.optimalUtilization) * params.slope1) *
      100
    );
  }
  const excessUtil =
    (utilization - params.optimalUtilization) /
    (1 - params.optimalUtilization);
  return (
    (params.baseRate + params.slope1 + excessUtil * params.slope2) * 100
  );
}

// Compute supply APY from borrow APY and utilization
export function computeSupplyAPY(
  borrowAPY: number,
  utilization: number,
  reserveFactor: number = 0.1
): number {
  return borrowAPY * utilization * (1 - reserveFactor);
}
