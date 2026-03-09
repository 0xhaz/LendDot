/// Predictive liquidation module — forward-looking health factor projection
///
/// Instead of waiting for health factor < 1.0, this module predicts *when*
/// a user's position will become liquidatable based on price trends and volatility.

const SCALE: u128 = 1_000_000_000_000_000_000;
const PROJECTION_BLOCKS: u64 = 300; // ~30 min at 6s/block

#[derive(Debug, Clone, PartialEq)]
pub enum LiquidationRisk {
    Safe,
    MediumRisk {
        estimated_blocks: u64,
        recommended_action: Action,
    },
    HighRisk {
        estimated_blocks: u64,
        recommended_action: Action,
    },
}

#[derive(Debug, Clone, PartialEq)]
pub enum Action {
    None,
    AddCollateral,
    ReduceBorrow,
    TightenLTV,
    SendWarning,
}

#[derive(Debug, Clone)]
pub struct PriceTrend {
    pub slope: i128,      // price change per block (scaled 1e18)
    pub intercept: i128,  // starting price (scaled 1e18)
    pub r_squared: u128,  // goodness of fit (scaled 1e18, 1.0 = perfect)
}

/// Simple linear regression on price data.
/// Returns slope and intercept for the price trend line.
pub fn linear_regression(prices: &[u128]) -> PriceTrend {
    let n = prices.len() as i128;
    if n < 2 {
        return PriceTrend {
            slope: 0,
            intercept: prices.first().map(|&p| p as i128).unwrap_or(0),
            r_squared: 0,
        };
    }

    // sum_x = 0 + 1 + ... + (n-1) = n*(n-1)/2
    let sum_x: i128 = n * (n - 1) / 2;
    let sum_x2: i128 = n * (n - 1) * (2 * n - 1) / 6;
    let sum_y: i128 = prices.iter().map(|&p| p as i128).sum();
    let sum_xy: i128 = prices
        .iter()
        .enumerate()
        .map(|(i, &p)| (i as i128) * (p as i128))
        .sum();

    let denominator = n * sum_x2 - sum_x * sum_x;
    if denominator == 0 {
        return PriceTrend {
            slope: 0,
            intercept: (sum_y / n),
            r_squared: 0,
        };
    }

    let slope = (n * sum_xy - sum_x * sum_y) / denominator;
    let intercept = (sum_y - slope * sum_x) / n;

    // R² = 1 - SS_res / SS_tot
    let mean_y = sum_y / n;
    let ss_tot: i128 = prices.iter().map(|&p| {
        let diff = p as i128 - mean_y;
        diff * diff
    }).sum();

    let ss_res: i128 = prices.iter().enumerate().map(|(i, &p)| {
        let predicted = intercept + slope * (i as i128);
        let diff = p as i128 - predicted;
        diff * diff
    }).sum();

    let r_squared = if ss_tot == 0 {
        SCALE
    } else {
        let ratio = (ss_res as u128) * SCALE / (ss_tot as u128);
        SCALE.saturating_sub(ratio)
    };

    PriceTrend { slope, intercept, r_squared }
}

/// Project health factor forward given current state and price trend.
///
/// current_hf: current health factor (scaled 1e18)
/// collateral_price_trend: price trend of collateral asset
/// collateral_price: current collateral price (scaled 1e18)
/// volatility: 30-day volatility (scaled 1e18, e.g., 0.15e18 = 15%)
pub fn predict_liquidation_risk(
    current_hf: u128,
    collateral_price_trend: &PriceTrend,
    collateral_price: u128,
    volatility: u128,
) -> LiquidationRisk {
    if current_hf == 0 || collateral_price == 0 {
        return LiquidationRisk::HighRisk {
            estimated_blocks: 0,
            recommended_action: Action::SendWarning,
        };
    }

    // Project price N blocks into the future
    // worst_case = current_price + slope * N - volatility_adjustment
    // volatility_adjustment = price * volatility * sqrt(N/blocks_per_year)
    // Simplified: volatility_adjustment ≈ price * volatility * N / 5000
    let vol_adjustment = if collateral_price > 0 {
        collateral_price / SCALE * volatility / SCALE * (PROJECTION_BLOCKS as u128) / 5000
    } else {
        0
    };

    let price_change = collateral_price_trend.slope * (PROJECTION_BLOCKS as i128);
    let worst_case_price_delta = price_change - (vol_adjustment as i128);

    // If price is expected to rise, position is safer
    if worst_case_price_delta >= 0 && current_hf >= SCALE * 12 / 10 {
        return LiquidationRisk::Safe;
    }

    // Estimate worst-case health factor
    // hf_new ≈ hf_current * (1 + price_delta / price)
    let price_ratio_change = if collateral_price > 0 {
        worst_case_price_delta * (SCALE as i128) / (collateral_price as i128)
    } else {
        0
    };

    let projected_hf = if price_ratio_change >= 0 {
        current_hf + (current_hf / SCALE * price_ratio_change as u128)
    } else {
        let decrease = ((-price_ratio_change) as u128) * current_hf / SCALE;
        current_hf.saturating_sub(decrease)
    };

    // Estimate blocks until liquidation (linear approximation)
    let blocks_until = if projected_hf >= SCALE {
        PROJECTION_BLOCKS
    } else if current_hf <= SCALE {
        0
    } else {
        let hf_deficit = current_hf - SCALE;
        let hf_drop_per_block = if PROJECTION_BLOCKS > 0 {
            current_hf.saturating_sub(projected_hf) / (PROJECTION_BLOCKS as u128)
        } else {
            0
        };
        if hf_drop_per_block > 0 {
            (hf_deficit / hf_drop_per_block) as u64
        } else {
            PROJECTION_BLOCKS
        }
    };

    if projected_hf < SCALE {
        LiquidationRisk::HighRisk {
            estimated_blocks: blocks_until,
            recommended_action: Action::SendWarning,
        }
    } else if projected_hf < SCALE * 12 / 10 {
        LiquidationRisk::MediumRisk {
            estimated_blocks: blocks_until,
            recommended_action: Action::AddCollateral,
        }
    } else {
        LiquidationRisk::Safe
    }
}

/// Batch scan users and return those at risk, sorted by urgency.
pub fn identify_at_risk_positions(
    user_data: &[(u128, PriceTrend, u128, u128)], // (hf, trend, price, vol) per user
) -> Vec<(usize, LiquidationRisk)> {
    let mut at_risk: Vec<(usize, LiquidationRisk)> = user_data
        .iter()
        .enumerate()
        .map(|(i, (hf, trend, price, vol))| {
            (i, predict_liquidation_risk(*hf, trend, *price, *vol))
        })
        .filter(|(_, risk)| !matches!(risk, LiquidationRisk::Safe))
        .collect();

    // Sort by urgency: HighRisk first, then by estimated blocks (ascending)
    at_risk.sort_by_key(|(_, risk)| match risk {
        LiquidationRisk::HighRisk { estimated_blocks, .. } => (0, *estimated_blocks),
        LiquidationRisk::MediumRisk { estimated_blocks, .. } => (1, *estimated_blocks),
        LiquidationRisk::Safe => (2, u64::MAX),
    });

    at_risk
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_linear_regression_flat() {
        let prices = vec![100 * SCALE, 100 * SCALE, 100 * SCALE, 100 * SCALE];
        let trend = linear_regression(&prices);
        assert_eq!(trend.slope, 0);
        assert_eq!(trend.intercept, 100 * SCALE as i128);
    }

    #[test]
    fn test_linear_regression_uptrend() {
        let prices: Vec<u128> = (100..110).map(|p| p * SCALE).collect();
        let trend = linear_regression(&prices);
        assert!(trend.slope > 0, "slope should be positive for uptrend");
    }

    #[test]
    fn test_linear_regression_downtrend() {
        let prices: Vec<u128> = (0..10).rev().map(|p| (p + 90) * SCALE).collect();
        let trend = linear_regression(&prices);
        assert!(trend.slope < 0, "slope should be negative for downtrend");
    }

    #[test]
    fn test_safe_position() {
        let trend = PriceTrend {
            slope: (SCALE / 100) as i128, // +1% per block
            intercept: (7 * SCALE) as i128,
            r_squared: SCALE * 9 / 10,
        };
        let risk = predict_liquidation_risk(
            SCALE * 2,           // health factor 2.0
            &trend,
            7 * SCALE,           // $7 price
            SCALE * 10 / 100,    // 10% volatility
        );
        assert_eq!(risk, LiquidationRisk::Safe);
    }

    #[test]
    fn test_high_risk_position() {
        let trend = PriceTrend {
            slope: -((SCALE / 50) as i128), // -2% per block (rapid decline)
            intercept: (7 * SCALE) as i128,
            r_squared: SCALE * 8 / 10,
        };
        let risk = predict_liquidation_risk(
            SCALE * 105 / 100,   // health factor 1.05 (barely safe)
            &trend,
            7 * SCALE,
            SCALE * 25 / 100,    // 25% volatility
        );
        match risk {
            LiquidationRisk::HighRisk { recommended_action, .. } => {
                assert_eq!(recommended_action, Action::SendWarning);
            }
            _ => panic!("Expected HighRisk, got {:?}", risk),
        }
    }

    #[test]
    fn test_batch_identifies_at_risk() {
        let flat_trend = PriceTrend { slope: 0, intercept: (7 * SCALE) as i128, r_squared: SCALE };
        let down_trend = PriceTrend { slope: -((SCALE / 30) as i128), intercept: (7 * SCALE) as i128, r_squared: SCALE };

        let users = vec![
            (SCALE * 2, flat_trend.clone(), 7 * SCALE, SCALE * 10 / 100),       // Safe
            (SCALE * 105 / 100, down_trend.clone(), 7 * SCALE, SCALE * 25 / 100), // At risk
            (SCALE * 3, flat_trend.clone(), 7 * SCALE, SCALE * 5 / 100),         // Very safe
        ];

        let at_risk = identify_at_risk_positions(&users);
        assert!(at_risk.len() >= 1, "Should identify at least 1 at-risk user");
        assert_eq!(at_risk[0].0, 1, "User 1 should be the most at risk");
    }
}
