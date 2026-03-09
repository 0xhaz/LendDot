/// Dynamic LTV module — adaptive loan-to-value based on market regime and volatility.

const SCALE: u128 = 1_000_000_000_000_000_000;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum MarketRegime {
    Bull,     // sustained uptrend
    Bear,     // sustained downtrend
    Sideways, // low volatility, no clear trend
    HighVol,  // high volatility regardless of direction
}

/// Detect market regime from recent price data.
///
/// Uses simple heuristics:
/// - Calculate return over window
/// - Calculate volatility (std dev of block-to-block returns)
/// - Classify regime
pub fn detect_regime(prices: &[u128]) -> MarketRegime {
    if prices.len() < 3 {
        return MarketRegime::Sideways;
    }

    let first = prices[0];
    let last = *prices.last().unwrap();

    if first == 0 {
        return MarketRegime::Sideways;
    }

    // Overall return as scaled value
    let return_pct = if last >= first {
        ((last - first) * SCALE) / first
    } else {
        ((first - last) * SCALE) / first
    };
    let is_positive = last >= first;

    // Calculate volatility (mean absolute deviation of returns)
    let mut total_abs_return: u128 = 0;
    for i in 1..prices.len() {
        let abs_change = if prices[i] >= prices[i - 1] {
            prices[i] - prices[i - 1]
        } else {
            prices[i - 1] - prices[i]
        };
        if prices[i - 1] > 0 {
            total_abs_return += (abs_change * SCALE) / prices[i - 1];
        }
    }
    let avg_vol = total_abs_return / (prices.len() as u128 - 1);

    let high_vol_threshold = SCALE * 3 / 100;   // 3% average daily move
    let trend_threshold = SCALE * 10 / 100;       // 10% total move

    if avg_vol > high_vol_threshold {
        MarketRegime::HighVol
    } else if return_pct > trend_threshold && is_positive {
        MarketRegime::Bull
    } else if return_pct > trend_threshold && !is_positive {
        MarketRegime::Bear
    } else {
        MarketRegime::Sideways
    }
}

/// Calculate rolling volatility from price data.
/// Returns annualized volatility scaled to 1e18.
pub fn volatility_score(prices: &[u128]) -> u128 {
    if prices.len() < 2 {
        return 0;
    }

    let mut sum_sq_return: u128 = 0;
    let mut count: u128 = 0;

    for i in 1..prices.len() {
        if prices[i - 1] == 0 {
            continue;
        }
        let abs_return = if prices[i] >= prices[i - 1] {
            ((prices[i] - prices[i - 1]) * SCALE) / prices[i - 1]
        } else {
            ((prices[i - 1] - prices[i]) * SCALE) / prices[i - 1]
        };
        // Approximate squared return: (r / SCALE)^2 * SCALE = r^2 / SCALE
        sum_sq_return += abs_return * abs_return / SCALE;
        count += 1;
    }

    if count == 0 {
        return 0;
    }

    // variance = mean of squared returns
    let variance = sum_sq_return / count;

    // Simple square root approximation using Newton's method (3 iterations)
    let mut x = variance;
    if x == 0 {
        return 0;
    }
    for _ in 0..10 {
        if x == 0 { break; }
        x = (x + variance * SCALE / x) / 2;
    }

    // Annualize: multiply by sqrt(blocks_per_year)
    // ~5,256,000 blocks/year at 6s/block, sqrt ≈ 2293
    x * 2293
}

/// Adjust base LTV based on market regime and volatility.
///
/// base_ltv: the default LTV in basis points (e.g., 7500)
/// regime: current market regime
/// vol: current volatility (scaled 1e18)
///
/// Returns adjusted LTV in basis points.
pub fn adjust_ltv(base_ltv: u128, regime: MarketRegime, vol: u128) -> u128 {
    let regime_multiplier: u128 = match regime {
        MarketRegime::Bull => 10200,      // +2% (more lenient in bull market)
        MarketRegime::Sideways => 10000,  // no change
        MarketRegime::Bear => 9500,       // -5% (tighter in bear market)
        MarketRegime::HighVol => 9000,    // -10% (much tighter in high volatility)
    };

    let regime_adjusted = base_ltv * regime_multiplier / 10000;

    // Further tighten if volatility is above 20%
    let vol_threshold = SCALE * 20 / 100;
    if vol > vol_threshold {
        // Reduce LTV by (vol - 20%) * 50 basis points per 1% excess
        let excess_vol = vol - vol_threshold;
        let vol_penalty = excess_vol * 50 / (SCALE / 100); // 50bp per 1%
        regime_adjusted.saturating_sub(vol_penalty)
    } else {
        regime_adjusted
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_detect_sideways() {
        let prices: Vec<u128> = vec![100, 101, 99, 100, 101, 100]
            .into_iter().map(|p| p * SCALE).collect();
        assert_eq!(detect_regime(&prices), MarketRegime::Sideways);
    }

    #[test]
    fn test_detect_bull() {
        let prices: Vec<u128> = (100..130).map(|p| p * SCALE).collect();
        assert_eq!(detect_regime(&prices), MarketRegime::Bull);
    }

    #[test]
    fn test_detect_bear() {
        let prices: Vec<u128> = (0..30).rev().map(|p| (p + 70) * SCALE).collect();
        assert_eq!(detect_regime(&prices), MarketRegime::Bear);
    }

    #[test]
    fn test_ltv_tighter_in_bear() {
        let base = 7500u128;
        let bull_ltv = adjust_ltv(base, MarketRegime::Bull, SCALE * 10 / 100);
        let bear_ltv = adjust_ltv(base, MarketRegime::Bear, SCALE * 10 / 100);
        assert!(bull_ltv > bear_ltv, "LTV should be lower in bear market");
    }

    #[test]
    fn test_ltv_tighter_in_high_vol() {
        let base = 7500u128;
        let normal = adjust_ltv(base, MarketRegime::Sideways, SCALE * 10 / 100);
        let high_vol = adjust_ltv(base, MarketRegime::HighVol, SCALE * 30 / 100);
        assert!(normal > high_vol, "LTV should be lower in high volatility");
    }

    #[test]
    fn test_volatility_score_flat() {
        let prices = vec![100 * SCALE; 10];
        assert_eq!(volatility_score(&prices), 0);
    }

    #[test]
    fn test_volatility_score_nonzero() {
        let prices: Vec<u128> = vec![100, 105, 95, 110, 90, 105, 95, 100]
            .into_iter().map(|p| p * SCALE).collect();
        let vol = volatility_score(&prices);
        assert!(vol > 0, "Volatile prices should produce nonzero vol score");
    }
}
