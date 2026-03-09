/// Liquidation execution module — batch processing and incentive calculation.

const SCALE: u128 = 1_000_000_000_000_000_000;
const BASIS_POINTS: u128 = 10_000;

#[derive(Debug, Clone)]
pub struct LiquidationTarget {
    pub user_index: usize,
    pub health_factor: u128,
    pub debt_amount: u128,
    pub collateral_amount: u128,
    pub liquidation_incentive: u128, // basis points
}

/// Calculate dynamic liquidation bonus based on how underwater the position is.
///
/// More underwater positions get higher bonuses to incentivize quick liquidation.
/// - health factor 0.95-1.0: 5% bonus (base)
/// - health factor 0.8-0.95: 7% bonus
/// - health factor < 0.8: 10% bonus
pub fn calculate_dynamic_bonus(health_factor: u128) -> u128 {
    if health_factor >= SCALE * 95 / 100 {
        500 // 5%
    } else if health_factor >= SCALE * 80 / 100 {
        700 // 7%
    } else {
        1000 // 10%
    }
}

/// Select and prioritize liquidation targets from a list of user health factors.
///
/// Returns targets sorted by urgency (lowest health factor first).
/// Only includes users with health factor < 1.0.
pub fn select_targets(
    users: &[(u128, u128, u128)], // (health_factor, debt_amount, collateral_amount) per user
    max_targets: usize,
) -> Vec<LiquidationTarget> {
    let mut targets: Vec<LiquidationTarget> = users
        .iter()
        .enumerate()
        .filter(|(_, (hf, _, _))| *hf < SCALE) // health factor < 1.0
        .map(|(i, (hf, debt, collateral))| LiquidationTarget {
            user_index: i,
            health_factor: *hf,
            debt_amount: *debt,
            collateral_amount: *collateral,
            liquidation_incentive: calculate_dynamic_bonus(*hf),
        })
        .collect();

    // Sort by health factor ascending (most underwater first)
    targets.sort_by_key(|t| t.health_factor);

    targets.truncate(max_targets);
    targets
}

/// Calculate the maximum amount of debt a liquidator should repay.
/// Close factor = 50% of the user's debt.
pub fn calculate_repay_amount(total_debt: u128, close_factor_bps: u128) -> u128 {
    total_debt * close_factor_bps / BASIS_POINTS
}

/// Calculate how much collateral the liquidator receives.
pub fn calculate_collateral_seized(
    debt_repaid: u128,
    debt_price: u128,
    collateral_price: u128,
    bonus_bps: u128,
) -> u128 {
    if collateral_price == 0 {
        return 0;
    }
    let debt_value = debt_repaid / SCALE * debt_price;
    // collateral = debt_value * (1 + bonus) / collateral_price
    // Rewrite to avoid overflow: debt_value * (BP + bonus) / (col_price * BP / SCALE)
    let bonus_mult = BASIS_POINTS + bonus_bps;
    debt_value * bonus_mult / (collateral_price / SCALE * BASIS_POINTS)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_dynamic_bonus_tiers() {
        assert_eq!(calculate_dynamic_bonus(SCALE * 98 / 100), 500);  // 5%
        assert_eq!(calculate_dynamic_bonus(SCALE * 90 / 100), 700);  // 7%
        assert_eq!(calculate_dynamic_bonus(SCALE * 70 / 100), 1000); // 10%
    }

    #[test]
    fn test_select_targets_filters_healthy() {
        let users = vec![
            (SCALE * 15 / 10, 1000 * SCALE, 2000 * SCALE), // healthy (1.5)
            (SCALE * 90 / 100, 1000 * SCALE, 900 * SCALE),  // underwater (0.9)
            (SCALE * 2, 500 * SCALE, 1500 * SCALE),          // very healthy (2.0)
            (SCALE * 80 / 100, 2000 * SCALE, 1600 * SCALE),  // underwater (0.8)
        ];

        let targets = select_targets(&users, 10);
        assert_eq!(targets.len(), 2);
        assert_eq!(targets[0].user_index, 3); // 0.8 hf — most at risk
        assert_eq!(targets[1].user_index, 1); // 0.9 hf
    }

    #[test]
    fn test_select_targets_respects_max() {
        let users: Vec<(u128, u128, u128)> = (0..10)
            .map(|i| (SCALE * (50 + i) / 100, 1000 * SCALE, 500 * SCALE))
            .collect();

        let targets = select_targets(&users, 3);
        assert_eq!(targets.len(), 3);
    }

    #[test]
    fn test_collateral_seized_calculation() {
        let seized = calculate_collateral_seized(
            500 * SCALE,    // repay 500 USDT
            1 * SCALE,      // USDT = $1
            7 * SCALE,      // DOT = $7
            500,            // 5% bonus
        );
        // 500 * 1 * 1.05 / 7 = 75 DOT
        assert_eq!(seized, 75 * SCALE);
    }

    #[test]
    fn test_repay_amount() {
        let repay = calculate_repay_amount(1000 * SCALE, 5000); // 50% close factor
        assert_eq!(repay, 500 * SCALE);
    }
}
