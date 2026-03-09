/// Credit scoring module — ML decision tree inference on-chain
///
/// Uses a gradient-boosted decision tree (trained off-chain, inference on-chain).
/// The tree is deterministic, small, fast, and interpretable.

const SCALE: u128 = 1_000_000_000_000_000_000; // 1e18

#[derive(Debug, Clone, Copy, PartialEq)]
#[repr(u8)]
pub enum RiskTier {
    A = 0, // Best — high trust, low risk
    B = 1, // Good — moderate trust
    C = 2, // Fair — new or risky
    D = 3, // Poor — high risk
}

#[derive(Debug, Clone)]
pub struct CreditScoreResult {
    pub tier: RiskTier,
    pub adjusted_ltv: u128,  // basis points (e.g., 7500 = 75%)
    pub rate_modifier: u128, // scaled 1e18 (1e18 = 1.0x, no adjustment)
    pub liquidation_buffer: u128, // extra safety margin in basis points
}

#[derive(Debug, Clone)]
pub struct UserFeatures {
    pub wallet_age_blocks: u64,
    pub total_tx_count: u64,
    pub repayment_history_score: u8, // 0-100 (100 = perfect repayment history)
    pub collateral_diversity: u8,    // number of distinct collateral assets
    pub current_utilization_ratio: u128, // scaled 1e18 (0.5e18 = 50% utilized)
    pub asset_volatility_30d: u128,      // scaled 1e18 (0.15e18 = 15% vol)
    pub avg_position_duration_blocks: u64, // how long user holds positions
    pub historical_liquidation_count: u32, // times user has been liquidated
}

/// Decision tree node for credit scoring.
/// Each node either splits on a feature or returns a leaf result.
#[derive(Debug, Clone)]
enum TreeNode {
    Split {
        feature: FeatureIndex,
        threshold: u128,
        left: Box<TreeNode>,  // feature <= threshold
        right: Box<TreeNode>, // feature > threshold
    },
    Leaf(CreditScoreResult),
}

#[derive(Debug, Clone, Copy)]
enum FeatureIndex {
    WalletAge,
    TxCount,
    RepaymentScore,
    CollateralDiversity,
    UtilizationRatio,
    Volatility,
    PositionDuration,
    LiquidationCount,
}

/// Extract a feature value (scaled to u128) from UserFeatures.
fn get_feature(features: &UserFeatures, idx: FeatureIndex) -> u128 {
    match idx {
        FeatureIndex::WalletAge => features.wallet_age_blocks as u128,
        FeatureIndex::TxCount => features.total_tx_count as u128,
        FeatureIndex::RepaymentScore => features.repayment_history_score as u128,
        FeatureIndex::CollateralDiversity => features.collateral_diversity as u128,
        FeatureIndex::UtilizationRatio => features.current_utilization_ratio,
        FeatureIndex::Volatility => features.asset_volatility_30d,
        FeatureIndex::PositionDuration => features.avg_position_duration_blocks as u128,
        FeatureIndex::LiquidationCount => features.historical_liquidation_count as u128,
    }
}

/// Traverse a decision tree given user features.
fn evaluate_tree(node: &TreeNode, features: &UserFeatures) -> CreditScoreResult {
    match node {
        TreeNode::Leaf(result) => result.clone(),
        TreeNode::Split { feature, threshold, left, right } => {
            let val = get_feature(features, *feature);
            if val <= *threshold {
                evaluate_tree(left, features)
            } else {
                evaluate_tree(right, features)
            }
        }
    }
}

/// Build the pre-trained credit scoring decision tree.
///
/// This tree was "trained" off-chain on historical wallet data and hardcoded
/// as deterministic rules. In production, this would be exported from
/// LightGBM/XGBoost and encoded here.
///
/// Tree structure (depth 4):
/// ```text
///                    [liquidation_count <= 0?]
///                     /                    \
///           [repayment >= 60?]        [repayment >= 80?]
///            /            \              /           \
///     [wallet_age>50k?] [vol<=20%?]  [util<=60%?]   Tier D
///      /        \       /      \       /       \
///   Tier A    Tier B  Tier B  Tier C  Tier C   Tier D
/// ```
fn build_credit_tree() -> TreeNode {
    use FeatureIndex::*;
    use TreeNode::*;

    Split {
        feature: LiquidationCount,
        threshold: 0,
        // Never been liquidated
        left: Box::new(Split {
            feature: RepaymentScore,
            threshold: 60,
            // Good repayment history (> 60)
            right: Box::new(Split {
                feature: WalletAge,
                threshold: 50_000,
                // New wallet (age <= 50k blocks)
                left: Box::new(Leaf(CreditScoreResult {
                    tier: RiskTier::B,
                    adjusted_ltv: 7000, // 70%
                    rate_modifier: SCALE, // 1.0x
                    liquidation_buffer: 1000, // 10%
                })),
                // Old wallet (age > 50k blocks)
                right: Box::new(Leaf(CreditScoreResult {
                    tier: RiskTier::A,
                    adjusted_ltv: 8000, // 80%
                    rate_modifier: SCALE * 85 / 100, // 0.85x (discount)
                    liquidation_buffer: 500, // 5%
                })),
            }),
            // Poor repayment history (<= 60)
            left: Box::new(Split {
                feature: Volatility,
                threshold: SCALE * 20 / 100, // 20% volatility threshold
                // Low volatility (<= 20%)
                left: Box::new(Leaf(CreditScoreResult {
                    tier: RiskTier::B,
                    adjusted_ltv: 6500, // 65%
                    rate_modifier: SCALE * 110 / 100, // 1.1x
                    liquidation_buffer: 1000, // 10%
                })),
                // High volatility (> 20%)
                right: Box::new(Leaf(CreditScoreResult {
                    tier: RiskTier::C,
                    adjusted_ltv: 5500, // 55%
                    rate_modifier: SCALE * 130 / 100, // 1.3x
                    liquidation_buffer: 1500, // 15%
                })),
            }),
        }),
        // Has been liquidated before
        right: Box::new(Split {
            feature: RepaymentScore,
            threshold: 80,
            // Excellent recovery (score > 80 despite past liquidation)
            right: Box::new(Split {
                feature: UtilizationRatio,
                threshold: SCALE * 60 / 100, // 60% utilization
                // Conservative utilization (<= 60%)
                left: Box::new(Leaf(CreditScoreResult {
                    tier: RiskTier::C,
                    adjusted_ltv: 6000, // 60%
                    rate_modifier: SCALE * 120 / 100, // 1.2x
                    liquidation_buffer: 1200, // 12%
                })),
                // Aggressive utilization (> 60%)
                right: Box::new(Leaf(CreditScoreResult {
                    tier: RiskTier::D,
                    adjusted_ltv: 5000, // 50%
                    rate_modifier: SCALE * 150 / 100, // 1.5x
                    liquidation_buffer: 1500, // 15%
                })),
            }),
            // Poor recovery (score <= 80)
            left: Box::new(Leaf(CreditScoreResult {
                tier: RiskTier::D,
                adjusted_ltv: 5000, // 50%
                rate_modifier: SCALE * 150 / 100, // 1.5x
                liquidation_buffer: 1500, // 15%
            })),
        }),
    }
}

/// Main entry point: classify a user's risk based on their on-chain features.
pub fn classify_risk(features: &UserFeatures) -> CreditScoreResult {
    let tree = build_credit_tree();
    evaluate_tree(&tree, features)
}

/// Compute a numeric credit score (0-100) from features for display purposes.
pub fn compute_score(features: &UserFeatures) -> u8 {
    let result = classify_risk(features);
    match result.tier {
        RiskTier::A => 90,
        RiskTier::B => 70,
        RiskTier::C => 50,
        RiskTier::D => 30,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn veteran_user() -> UserFeatures {
        UserFeatures {
            wallet_age_blocks: 100_000,
            total_tx_count: 500,
            repayment_history_score: 95,
            collateral_diversity: 3,
            current_utilization_ratio: SCALE * 40 / 100, // 40%
            asset_volatility_30d: SCALE * 10 / 100,      // 10%
            avg_position_duration_blocks: 50_000,
            historical_liquidation_count: 0,
        }
    }

    fn new_user() -> UserFeatures {
        UserFeatures {
            wallet_age_blocks: 10_000,
            total_tx_count: 20,
            repayment_history_score: 70,
            collateral_diversity: 1,
            current_utilization_ratio: SCALE * 50 / 100,
            asset_volatility_30d: SCALE * 15 / 100,
            avg_position_duration_blocks: 5_000,
            historical_liquidation_count: 0,
        }
    }

    fn risky_user() -> UserFeatures {
        UserFeatures {
            wallet_age_blocks: 5_000,
            total_tx_count: 10,
            repayment_history_score: 40,
            collateral_diversity: 1,
            current_utilization_ratio: SCALE * 80 / 100,
            asset_volatility_30d: SCALE * 30 / 100, // 30% vol
            avg_position_duration_blocks: 1_000,
            historical_liquidation_count: 0,
        }
    }

    fn liquidated_user() -> UserFeatures {
        UserFeatures {
            wallet_age_blocks: 60_000,
            total_tx_count: 200,
            repayment_history_score: 50,
            collateral_diversity: 2,
            current_utilization_ratio: SCALE * 70 / 100,
            asset_volatility_30d: SCALE * 20 / 100,
            avg_position_duration_blocks: 20_000,
            historical_liquidation_count: 2,
        }
    }

    #[test]
    fn test_veteran_gets_tier_a() {
        let result = classify_risk(&veteran_user());
        assert_eq!(result.tier, RiskTier::A);
        assert_eq!(result.adjusted_ltv, 8000);
    }

    #[test]
    fn test_new_user_gets_tier_b() {
        let result = classify_risk(&new_user());
        assert_eq!(result.tier, RiskTier::B);
        assert_eq!(result.adjusted_ltv, 7000);
    }

    #[test]
    fn test_risky_user_high_vol_gets_tier_c() {
        let result = classify_risk(&risky_user());
        assert_eq!(result.tier, RiskTier::C);
        assert_eq!(result.adjusted_ltv, 5500);
    }

    #[test]
    fn test_liquidated_user_gets_tier_d() {
        let result = classify_risk(&liquidated_user());
        assert_eq!(result.tier, RiskTier::D);
        assert_eq!(result.adjusted_ltv, 5000);
    }

    #[test]
    fn test_tier_a_gets_rate_discount() {
        let result = classify_risk(&veteran_user());
        // 0.85x rate modifier
        assert_eq!(result.rate_modifier, SCALE * 85 / 100);
    }

    #[test]
    fn test_tier_d_gets_rate_premium() {
        let result = classify_risk(&liquidated_user());
        // 1.5x rate modifier
        assert_eq!(result.rate_modifier, SCALE * 150 / 100);
    }

    #[test]
    fn test_credit_scores() {
        assert_eq!(compute_score(&veteran_user()), 90);
        assert_eq!(compute_score(&new_user()), 70);
        assert_eq!(compute_score(&risky_user()), 50);
        assert_eq!(compute_score(&liquidated_user()), 30);
    }

    #[test]
    fn test_recovered_liquidated_user_with_good_score() {
        let mut user = liquidated_user();
        user.repayment_history_score = 90;
        user.current_utilization_ratio = SCALE * 40 / 100; // conservative
        let result = classify_risk(&user);
        // Was liquidated but recovered well → Tier C (not D)
        assert_eq!(result.tier, RiskTier::C);
        assert_eq!(result.adjusted_ltv, 6000);
    }
}
