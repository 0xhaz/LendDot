// Deployed contract addresses on Polkadot Hub TestNet (420420417)
export const ADDRESSES = {
  lendingPool: "0xAB71884EB0Fda707c1B4C40874925801C739Cb65" as `0x${string}`,
  oracle: "0x72c7C0c2A3DAcDC1FcBe2F3fABc2450b10Cc8c85" as `0x${string}`,
  riskEngine: "0xb9eed1261aba78e9b8e9fc2be542494372556e1c" as `0x${string}`, // PVM (Rust)
  tokens: {
    DOT: "0x9698E81F4314ADF1fE4E70F54907a869c25edB79" as `0x${string}`,
    USDT: "0x2e7617bb67dB8d4f0D4A6115776255a742e8EAc3" as `0x${string}`,
    USDC: "0xa624dA6FDc7E47cceAc2715300566Eb7bD7E450e" as `0x${string}`,
    WETH: "0x2D8636b831bcC1ABB9D4Ad7c07156836CDC5edd3" as `0x${string}`,
  },
} as const;

export const LENDING_POOL_ABI = [
  // --- Write Functions ---
  {
    type: "function",
    name: "deposit",
    inputs: [
      { name: "asset", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "withdraw",
    inputs: [
      { name: "asset", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "borrow",
    inputs: [
      { name: "asset", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "repay",
    inputs: [
      { name: "asset", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  // --- Read Functions ---
  {
    type: "function",
    name: "getHealthFactor",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMarketCount",
    inputs: [],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getMarketData",
    inputs: [{ name: "asset", type: "address" }],
    outputs: [
      { name: "totalSupply", type: "uint256" },
      { name: "totalBorrows", type: "uint256" },
      { name: "totalReserves", type: "uint256" },
      { name: "borrowIndex", type: "uint256" },
      { name: "ldToken", type: "address" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getUserCollateralUSD",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ name: "total", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getUserBorrowsUSD",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ name: "total", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "markets",
    inputs: [{ name: "", type: "address" }],
    outputs: [
      { name: "isActive", type: "bool" },
      { name: "asset", type: "address" },
      { name: "ldToken", type: "address" },
      { name: "interestRateModel", type: "address" },
      { name: "totalSupply", type: "uint256" },
      { name: "totalBorrows", type: "uint256" },
      { name: "totalReserves", type: "uint256" },
      { name: "reserveFactor", type: "uint256" },
      { name: "collateralFactor", type: "uint256" },
      { name: "liquidationThreshold", type: "uint256" },
      { name: "liquidationBonus", type: "uint256" },
      { name: "borrowIndex", type: "uint256" },
      { name: "lastAccrualTimestamp", type: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "positions",
    inputs: [
      { name: "", type: "address" },
      { name: "", type: "address" },
    ],
    outputs: [
      { name: "depositAmount", type: "uint256" },
      { name: "borrowAmount", type: "uint256" },
      { name: "borrowIndex", type: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "marketList",
    inputs: [{ name: "", type: "uint256" }],
    outputs: [{ name: "", type: "address" }],
    stateMutability: "view",
  },
] as const;

export const ORACLE_ABI = [
  {
    type: "function",
    name: "getPrice",
    inputs: [{ name: "asset", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
] as const;

export const INTEREST_RATE_ABI = [
  {
    type: "function",
    name: "getBorrowRate",
    inputs: [
      { name: "totalSupply", type: "uint256" },
      { name: "totalBorrows", type: "uint256" },
    ],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSupplyRate",
    inputs: [
      { name: "totalSupply", type: "uint256" },
      { name: "totalBorrows", type: "uint256" },
      { name: "reserveFactor", type: "uint256" },
    ],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
] as const;

export const ERC20_ABI = [
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ name: "", type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "allowance",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "symbol",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "mint",
    inputs: [
      { name: "to", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
] as const;

export const RISK_ENGINE_ABI = [
  {
    type: "function",
    name: "computeCreditScore",
    inputs: [
      { name: "walletAgeBlocks", type: "uint64" },
      { name: "totalTxCount", type: "uint64" },
      { name: "repaymentHistoryScore", type: "uint8" },
      { name: "collateralDiversity", type: "uint8" },
      { name: "utilizationRatio", type: "uint128" },
      { name: "assetVolatility30d", type: "uint128" },
      { name: "avgPositionDuration", type: "uint64" },
      { name: "liquidationCount", type: "uint32" },
    ],
    outputs: [
      { name: "tier", type: "uint8" },
      { name: "score", type: "uint8" },
      { name: "maxLtv", type: "uint128" },
      { name: "rateMultiplier", type: "uint128" },
      { name: "liquidationBuffer", type: "uint128" },
    ],
    stateMutability: "pure",
  },
] as const;
