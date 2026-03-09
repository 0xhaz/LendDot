/// Scale factor for fixed-point math (1e18)
const SCALE: u128 = 1_000_000_000_000_000_000;

/// Basis points denominator
const BASIS_POINTS: u128 = 10_000;

#[derive(Debug, Clone)]
pub struct UserPositionData {
    pub deposit_amount: u128,
    pub borrow_amount: u128,
    pub liquidation_threshold: u128, // in basis points
}

#[derive(Debug, Clone, PartialEq)]
pub enum HealthStatus {
    Safe,
    Warning,   // health factor between 1.0 and 1.2
    AtRisk,    // health factor below 1.0
}

/// Compute health factor for a single user across all their positions.
///
/// Returns health factor scaled to 1e18 (1e18 = 1.0).
/// Returns u128::MAX if user has no borrows.
pub fn compute_health_factor(positions: &[UserPositionData]) -> u128 {
    let mut total_collateral_value: u128 = 0;
    let mut total_borrow_value: u128 = 0;

    for pos in positions {
        if pos.deposit_amount > 0 {
            // collateral = deposit * liquidation_threshold / BASIS_POINTS
            // Divide by BASIS_POINTS first to keep values within u128 range
            total_collateral_value += pos.deposit_amount / BASIS_POINTS * pos.liquidation_threshold;
        }
        total_borrow_value += pos.borrow_amount;
    }

    if total_borrow_value == 0 {
        return u128::MAX;
    }

    // health_factor = collateral / borrows scaled to 1e18
    // Both collateral and borrows are already in 1e18 scale, so dividing them
    // gives a raw ratio. We then scale the result to 1e18.
    // Use: hf = collateral * SCALE / borrows
    // But collateral * SCALE can overflow, so we simplify:
    // Since both are in 1e18, collateral/borrows gives the ratio directly.
    // Multiply by SCALE for precision: use u128 carefully.
    //
    // Max collateral ~ 1e12 tokens * 1e18 scale / 1e4 BP * 1e4 threshold = ~1e30
    // SCALE = 1e18, so collateral * SCALE could be ~1e48 which overflows.
    //
    // Solution: since both values are already scaled by 1e18,
    // collateral / borrows * SCALE loses precision.
    // Instead: collateral * (SCALE / gcd_divisor) / (borrows / gcd_divisor)
    // Simplest: divide both by a common factor first.
    let divisor = 1_000_000_000u128; // 1e9
    let scaled_collateral = total_collateral_value / divisor;
    let scaled_borrows = total_borrow_value / divisor;
    scaled_collateral * SCALE / scaled_borrows
}

/// Classify health status based on health factor.
pub fn classify_health(health_factor: u128) -> HealthStatus {
    if health_factor >= SCALE * 12 / 10 {
        HealthStatus::Safe
    } else if health_factor >= SCALE {
        HealthStatus::Warning
    } else {
        HealthStatus::AtRisk
    }
}

/// Batch health check: compute and sort users by health factor (ascending).
///
/// Returns Vec of (user_index, health_factor) sorted by most at-risk first.
pub fn batch_health_check(users: &[Vec<UserPositionData>]) -> Vec<(usize, u128)> {
    let mut results: Vec<(usize, u128)> = users
        .iter()
        .enumerate()
        .map(|(i, positions)| (i, compute_health_factor(positions)))
        .collect();

    results.sort_by_key(|&(_, hf)| hf);
    results
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_no_borrows_returns_max() {
        let positions = vec![UserPositionData {
            deposit_amount: 1000 * SCALE,
            borrow_amount: 0,
            liquidation_threshold: 7500,
        }];
        assert_eq!(compute_health_factor(&positions), u128::MAX);
    }

    #[test]
    fn test_healthy_position() {
        let positions = vec![UserPositionData {
            deposit_amount: 1000 * SCALE,
            borrow_amount: 500 * SCALE,
            liquidation_threshold: 7500, // 75%
        }];
        let hf = compute_health_factor(&positions);
        // 1000 * 0.75 / 500 = 1.5 → 1.5e18
        assert_eq!(hf, SCALE * 15 / 10);
        assert_eq!(classify_health(hf), HealthStatus::Safe);
    }

    #[test]
    fn test_at_risk_position() {
        let positions = vec![UserPositionData {
            deposit_amount: 1000 * SCALE,
            borrow_amount: 800 * SCALE,
            liquidation_threshold: 7500,
        }];
        let hf = compute_health_factor(&positions);
        // 1000 * 0.75 / 800 = 0.9375 → below 1.0
        assert_eq!(classify_health(hf), HealthStatus::AtRisk);
    }

    #[test]
    fn test_batch_sorts_by_risk() {
        let users = vec![
            vec![UserPositionData {
                deposit_amount: 1000 * SCALE,
                borrow_amount: 500 * SCALE,
                liquidation_threshold: 7500,
            }],
            vec![UserPositionData {
                deposit_amount: 1000 * SCALE,
                borrow_amount: 900 * SCALE,
                liquidation_threshold: 7500,
            }],
            vec![UserPositionData {
                deposit_amount: 1000 * SCALE,
                borrow_amount: 100 * SCALE,
                liquidation_threshold: 7500,
            }],
        ];

        let results = batch_health_check(&users);
        // User 1 (900 borrow) should be first (most at risk)
        assert_eq!(results[0].0, 1);
        // User 0 (500 borrow) should be second
        assert_eq!(results[1].0, 0);
        // User 2 (100 borrow) should be last (safest)
        assert_eq!(results[2].0, 2);
    }
}
