# LendDot AI Models — On-Chain ML Approach

## Why On-Chain AI?

Traditional DeFi protocols use static, manually-tuned parameters. LendDot brings machine learning inference directly on-chain using Polkadot's PVM (PolkaVM, RISC-V). This gives us:

1. **Trustlessness** — AI decisions are verifiable on-chain, not black-box off-chain services
2. **Determinism** — Same inputs always produce same outputs (no floating point, all fixed-point)
3. **Composability** — Other contracts can call the risk engine
4. **No oracle dependency for risk scoring** — the model runs locally in PVM

## Model 1: Credit Scoring (Decision Tree)

### Training (Off-Chain)

In production, the model would be trained off-chain using historical wallet data:
- XGBoost/LightGBM gradient-boosted decision tree
- Training data: wallet age, transaction history, past repayment behavior, liquidation events
- Export: tree structure encoded as nested if/else rules

### Inference (On-Chain, PVM)

The trained tree is hardcoded as Rust enums:

```rust
enum TreeNode {
    Split { feature, threshold, left, right },
    Leaf(CreditScoreResult),
}
```

Inference is O(depth) — our tree is depth 4, so exactly 4 comparisons per classification. This is extremely lightweight (microseconds, minimal gas).

### Why Decision Trees?

- **Deterministic**: No randomness, no floating-point — perfect for blockchain
- **Interpretable**: Each decision path can be explained ("you were classified B because wallet_age > 50k blocks AND repayment_score > 60")
- **Compact**: A depth-4 tree with 8 features fits in a few hundred bytes of Rust code
- **Fast**: O(depth) inference with simple integer comparisons

## Model 2: Predictive Liquidation (Linear Regression)

### Method

1. Collect N recent prices for an asset
2. Fit simple linear regression: `price = slope × block + intercept`
3. Calculate R² to measure trend reliability
4. Project price forward K blocks
5. Compute projected health factor at predicted price
6. If projected HF < 1.0, flag as at-risk

### Fixed-Point Math

All computations use u128 scaled to 1e18 (similar to Solidity's WAD math):

```rust
const SCALE: u128 = 1_000_000_000_000_000_000; // 1e18

// Regression uses:
// slope = (n * Σxy - Σx * Σy) / (n * Σx² - (Σx)²)
// All intermediate values kept in u128 with careful overflow prevention
```

### Overflow Prevention Pattern

Key challenge: u128 max = ~3.4 × 10³⁸, but multiplying two 1e18-scaled values gives 1e36, leaving only 100× headroom. Our approach:

```rust
// Instead of: a * b * c (potential overflow)
// We do: (a / divisor) * b * c / remaining_divisor
let divisor = 1_000_000_000u128; // 1e9
let result = (a / divisor) * SCALE / (b / divisor);
```

## Model 3: Market Regime Detection

### Method

Classifies current market into one of four regimes:

1. **Bull**: >10% total return, low average daily volatility (<3%)
2. **Bear**: >10% decline, low average daily volatility (<3%)
3. **Sideways**: <10% total move, low volatility
4. **HighVol**: Average daily move >3% regardless of direction

### Volatility Scoring

Uses Newton's method (10 iterations) for integer square root:

```rust
// Variance = mean of squared returns
// Std dev = sqrt(variance) via Newton's method
// Annualize: × sqrt(blocks_per_year) ≈ × 2293
```

## Model 4: Anomaly Detection

### Flash Loan Detection

Heuristic-based (not ML):
- Same-block borrow + repay
- Amount > 50% of total pool
- Full or near-full repayment (>95%)

### Oracle Sanity

Statistical deviation check:
- Compare reported price to historical average
- Flag if deviation exceeds threshold (e.g., 10%)
- Higher deviations get higher confidence scores

## Future Work

- **Ensemble models**: Combine multiple weak learners for better credit scoring
- **Auto-retraining**: Governance-approved model updates based on new data
- **ZK proofs**: Prove model inference correctness without revealing model weights
- **Cross-chain data**: Use XCM to aggregate user history from multiple parachains
