/// Anomaly detection module — flash loan and oracle manipulation detection.

const SCALE: u128 = 1_000_000_000_000_000_000;

#[derive(Debug, Clone, PartialEq)]
pub enum AnomalyType {
    FlashLoanSuspicion,
    OracleDeviation,
    UnusualVolumeSpike,
}

#[derive(Debug, Clone)]
pub struct AnomalyResult {
    pub detected: bool,
    pub anomaly_type: Option<AnomalyType>,
    pub confidence: u128, // 0 to SCALE
    pub recommended_action: AnomalyAction,
}

#[derive(Debug, Clone, PartialEq)]
pub enum AnomalyAction {
    None,
    PauseNewBorrows,
    ReduceLTV,
    FlagForReview,
}

/// Detect potential flash loan attack pattern.
///
/// Flash loans typically show:
/// 1. Very large borrow and repay in same block
/// 2. Massive position changes in single block
/// 3. Unusual debt-to-collateral ratio changes
pub fn detect_flash_loan(
    borrow_amount: u128,
    repay_amount: u128,
    same_block: bool,
    pool_total_borrows: u128,
) -> AnomalyResult {
    if !same_block {
        return AnomalyResult {
            detected: false,
            anomaly_type: None,
            confidence: 0,
            recommended_action: AnomalyAction::None,
        };
    }

    // If borrow+repay in same block AND amount is > 50% of pool
    // Check if borrow is > 50% of pool (avoid overflow by comparing directly)
    let pool_ratio = if pool_total_borrows > 0 {
        // Equivalent to borrow/pool > 0.5, i.e., 2*borrow > pool
        if borrow_amount > pool_total_borrows / 2 { SCALE } else { 0 }
    } else if borrow_amount > 0 {
        SCALE // 100% if pool was empty
    } else {
        0
    };

    let is_large = pool_ratio > SCALE / 2; // > 50% of pool
    let is_full_repay = repay_amount >= borrow_amount * 95 / 100; // repaid 95%+

    if is_large && is_full_repay {
        AnomalyResult {
            detected: true,
            anomaly_type: Some(AnomalyType::FlashLoanSuspicion),
            confidence: SCALE * 90 / 100,
            recommended_action: AnomalyAction::PauseNewBorrows,
        }
    } else if same_block && is_full_repay {
        AnomalyResult {
            detected: true,
            anomaly_type: Some(AnomalyType::FlashLoanSuspicion),
            confidence: SCALE * 50 / 100,
            recommended_action: AnomalyAction::FlagForReview,
        }
    } else {
        AnomalyResult {
            detected: false,
            anomaly_type: None,
            confidence: 0,
            recommended_action: AnomalyAction::None,
        }
    }
}

/// Validate oracle price against multiple sources or historical data.
///
/// Checks if the reported price deviates too far from historical average.
pub fn oracle_sanity_check(
    reported_price: u128,
    historical_prices: &[u128],
    max_deviation_bps: u128, // e.g., 1000 = 10%
) -> AnomalyResult {
    if historical_prices.is_empty() || reported_price == 0 {
        return AnomalyResult {
            detected: false,
            anomaly_type: None,
            confidence: 0,
            recommended_action: AnomalyAction::None,
        };
    }

    // Calculate median of historical prices (simple: use average for efficiency)
    let sum: u128 = historical_prices.iter().sum();
    let avg = sum / historical_prices.len() as u128;

    if avg == 0 {
        return AnomalyResult {
            detected: false,
            anomaly_type: None,
            confidence: 0,
            recommended_action: AnomalyAction::None,
        };
    }

    let deviation = if reported_price >= avg {
        (reported_price - avg) * 10_000 / avg
    } else {
        (avg - reported_price) * 10_000 / avg
    };

    if deviation > max_deviation_bps {
        let confidence = if deviation > max_deviation_bps * 2 {
            SCALE * 95 / 100 // very high confidence
        } else {
            SCALE * 70 / 100
        };

        AnomalyResult {
            detected: true,
            anomaly_type: Some(AnomalyType::OracleDeviation),
            confidence,
            recommended_action: AnomalyAction::PauseNewBorrows,
        }
    } else {
        AnomalyResult {
            detected: false,
            anomaly_type: None,
            confidence: 0,
            recommended_action: AnomalyAction::None,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_flash_loan_detected() {
        let result = detect_flash_loan(
            1000 * SCALE,  // borrow 1000
            1000 * SCALE,  // repay 1000
            true,          // same block
            1500 * SCALE,  // pool has 1500 total
        );
        assert!(result.detected);
        assert_eq!(result.anomaly_type, Some(AnomalyType::FlashLoanSuspicion));
        assert_eq!(result.recommended_action, AnomalyAction::PauseNewBorrows);
    }

    #[test]
    fn test_normal_borrow_not_flagged() {
        let result = detect_flash_loan(
            100 * SCALE,
            0,
            false, // different blocks
            5000 * SCALE,
        );
        assert!(!result.detected);
    }

    #[test]
    fn test_oracle_deviation_detected() {
        let history = vec![100 * SCALE, 101 * SCALE, 99 * SCALE, 100 * SCALE, 102 * SCALE];
        let result = oracle_sanity_check(
            150 * SCALE, // 50% above average
            &history,
            1000, // 10% max deviation
        );
        assert!(result.detected);
        assert_eq!(result.anomaly_type, Some(AnomalyType::OracleDeviation));
    }

    #[test]
    fn test_oracle_normal_price_ok() {
        let history = vec![100 * SCALE, 101 * SCALE, 99 * SCALE, 100 * SCALE];
        let result = oracle_sanity_check(
            102 * SCALE, // 2% above average — within 10% threshold
            &history,
            1000,
        );
        assert!(!result.detected);
    }
}
