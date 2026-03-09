# LendDot Architecture — Technical Deep-Dive

## Overview

LendDot uses a dual-VM architecture on Polkadot Hub:

- **EVM Layer** (Solidity): Core lending protocol — deposits, borrows, repayments, liquidations, interest accrual
- **PVM Layer** (Rust/RISC-V): AI risk engine — credit scoring, predictive liquidation, dynamic parameters, anomaly detection

## EVM Contracts

### LendingPool.sol

The core contract handling all lending operations.

**Key design decisions:**
- `via_ir = true` in Foundry config to handle the 13-field `Market` struct (stack-too-deep without IR)
- Oracle-based price feeds for cross-asset health factor calculation
- Close factor of 50% — liquidators repay half the debt, receive collateral + bonus
- `ReentrancyGuard` on all state-changing functions

**Market struct:**
```solidity
struct Market {
    bool isActive;
    IERC20 asset;
    LdToken ldToken;
    IInterestRateModel interestRateModel;
    uint256 totalSupply;
    uint256 totalBorrows;
    uint256 totalReserves;
    uint256 reserveFactor;      // basis points
    uint256 collateralFactor;   // LTV in basis points
    uint256 liquidationThreshold;
    uint256 liquidationBonus;
    uint256 borrowIndex;        // cumulative interest, scaled 1e18
    uint256 lastAccrualTimestamp;
}
```

**Health factor calculation:**
```
HF = Σ(deposit_i × price_i × liquidationThreshold_i) / Σ(borrow_i × price_i)
```

If HF < 1.0, the position is liquidatable.

### InterestRateModel.sol

Dual-slope interest rate model (Aave/Compound style):

```
Below optimal utilization:
  rate = baseRate + (utilization / optimalUtil) × slope1

Above optimal utilization:
  rate = baseRate + slope1 + ((util - optimal) / (1 - optimal)) × slope2
```

Configured per asset:
- DOT: base=2%, slope1=4%, slope2=75%, optimal=80%
- USDT/USDC: base=1%, slope1=3%, slope2=60%, optimal=90%
- WETH: base=2%, slope1=5%, slope2=80%, optimal=80%

### LdToken.sol

ERC-20 receipt tokens minted 1:1 on deposit. Only the LendingPool can mint/burn.

### PriceOracle.sol

Simple owner-settable oracle for hackathon. In production: DIA on Polkadot or Chainlink via XCM.

## PVM Risk Engine (Rust)

### Credit Scoring — `credit_score.rs`

**Model:** Pre-trained gradient-boosted decision tree (depth 4), hardcoded as Rust enums.

**Features (8 inputs):**
| Feature | Type | Description |
|---------|------|-------------|
| wallet_age_blocks | u64 | Age of wallet in blocks |
| total_tx_count | u64 | Historical transaction count |
| repayment_history_score | u8 | 0–100, perfect = 100 |
| collateral_diversity | u8 | Number of distinct collateral assets |
| current_utilization_ratio | u128 | Scaled 1e18 |
| asset_volatility_30d | u128 | 30-day rolling volatility |
| avg_position_duration_blocks | u64 | How long positions are held |
| historical_liquidation_count | u32 | Past liquidation events |

**Output (4 tiers):**
| Tier | Score | Adjusted LTV | Rate Modifier | Liq Buffer |
|------|-------|-------------|---------------|------------|
| A | 90 | 80% | 0.85x (15% discount) | 5% |
| B | 70 | 70% | 1.0x (standard) | 10% |
| C | 50 | 60% | 1.2x (20% premium) | 12% |
| D | 30 | 50% | 1.5x (50% premium) | 15% |

**Tree structure:**
```
                [liquidation_count <= 0?]
                 /                    \
       [repayment >= 60?]        [repayment >= 80?]
        /            \              /           \
 [wallet_age>50k?] [vol<=20%?]  [util<=60%?]   Tier D
  /        \       /      \       /       \
Tier A    Tier B  Tier B  Tier C  Tier C   Tier D
```

### Predictive Liquidation — `predictive_liquidation.rs`

**Method:** Linear regression on price windows.

1. Fit slope/intercept to recent N-block price history
2. Project price forward using trend
3. Calculate projected health factor at future prices
4. Classify risk: Safe / MediumRisk / HighRisk
5. Batch-scan all users, flag those projected to breach HF < 1.0

### Dynamic LTV — `dynamic_ltv.rs`

**Market regime detection:**
- Computes overall return and mean absolute deviation of block-to-block returns
- Classifies: Bull (>10% up, low vol), Bear (>10% down, low vol), Sideways (<10% change), HighVol (>3% avg daily move)

**LTV adjustment:**
- Bull: +2% (more lenient)
- Sideways: no change
- Bear: -5% (tighter)
- HighVol: -10% + additional penalty per 1% excess volatility above 20%

### Anomaly Detection — `anomaly_detection.rs`

**Flash loan detection:**
- Flags same-block borrow+repay where amount > 50% of pool
- High confidence (90%) → pause new borrows
- Medium confidence (50%) → flag for review

**Oracle sanity check:**
- Compares reported price to historical average
- If deviation > max_deviation_bps → flag anomaly
- Double deviation → 95% confidence, pause borrows

### Auto Governance — `auto_gov.rs`

Evaluates market conditions and proposes parameter changes:
- High utilization → increase base rate
- Low utilization → decrease base rate
- Bear market → tighten LTV
- Emergency (>95% utilization + high vol) → pause market

## Frontend Architecture

Next.js 16 App Router with client-side state management (hooks).

**Hooks:**
- `useMarkets` — reads market data from mock config (production: contract reads)
- `usePositions` — manages user position state with deposit/withdraw/borrow/repay
- `useCreditScore` — returns credit tier from PVM engine

**Key components:**
- `HealthBar` — visual health factor with color coding
- `CreditScoreBadge` — AI credit score display
- `LiquidationAlert` — risk warning banner
- `MarketTable` — reusable market data display

**AI Advisor:**
- Server-side API route (`/api/advisor`) proxies to Claude Sonnet
- Injects portfolio context (positions, health factor, credit tier)
- System prompt tailored to DeFi risk advisory
