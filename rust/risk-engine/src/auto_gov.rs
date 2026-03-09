/// AutoGov module — AI-driven protocol governance agent.
///
/// Monitors market conditions and proposes parameter changes
/// (interest rates, LTV limits, liquidation bonuses) based on data.

use crate::dynamic_ltv::MarketRegime;

const SCALE: u128 = 1_000_000_000_000_000_000;

#[derive(Debug, Clone)]
pub struct MarketConditions {
    pub utilization_rate: u128,   // scaled 1e18
    pub volatility_30d: u128,    // scaled 1e18
    pub liquidation_frequency: u32, // liquidations in last N blocks
    pub regime: MarketRegime,
    pub current_base_rate: u128,  // current base borrow rate (scaled 1e18)
    pub current_ltv: u128,        // current LTV in basis points
}

#[derive(Debug, Clone, PartialEq)]
pub enum ProposalType {
    AdjustBaseRate { new_rate: u128 },
    AdjustLTV { new_ltv: u128 },
    AdjustLiquidationBonus { new_bonus: u128 },
    PauseMarket,
}

#[derive(Debug, Clone)]
pub struct Proposal {
    pub proposal_type: ProposalType,
    pub urgency: u8, // 0-100
    pub reason: &'static str,
}

/// Evaluate market conditions and return a proposal if action is needed.
pub fn evaluate_and_propose(conditions: &MarketConditions) -> Option<Proposal> {
    // Priority 1: Emergency — extreme conditions
    if conditions.liquidation_frequency > 10 && conditions.regime == MarketRegime::HighVol {
        return Some(Proposal {
            proposal_type: ProposalType::PauseMarket,
            urgency: 100,
            reason: "Cascade liquidation risk — high vol + frequent liquidations",
        });
    }

    // Priority 2: Utilization too high (>95%) — spike rates
    if conditions.utilization_rate > SCALE * 95 / 100 {
        let rate_bump = conditions.current_base_rate * 150 / 100; // +50%
        return Some(Proposal {
            proposal_type: ProposalType::AdjustBaseRate { new_rate: rate_bump },
            urgency: 80,
            reason: "Utilization > 95% — increasing borrow rate to incentivize repayment",
        });
    }

    // Priority 3: Bear market with rising volatility — tighten LTV
    if conditions.regime == MarketRegime::Bear && conditions.volatility_30d > SCALE * 20 / 100 {
        let new_ltv = conditions.current_ltv.saturating_sub(500); // -5%
        if new_ltv >= 4000 { // floor at 40%
            return Some(Proposal {
                proposal_type: ProposalType::AdjustLTV { new_ltv },
                urgency: 70,
                reason: "Bear market with high volatility — tightening LTV to prevent liquidations",
            });
        }
    }

    // Priority 4: High volatility — increase liquidation bonus
    if conditions.volatility_30d > SCALE * 25 / 100 {
        return Some(Proposal {
            proposal_type: ProposalType::AdjustLiquidationBonus { new_bonus: 800 }, // 8%
            urgency: 50,
            reason: "High volatility — increasing liquidation bonus to incentivize liquidators",
        });
    }

    // Priority 5: Very low utilization (<20%) — lower rates to attract borrowers
    if conditions.utilization_rate < SCALE * 20 / 100 {
        let new_rate = conditions.current_base_rate * 80 / 100; // -20%
        return Some(Proposal {
            proposal_type: ProposalType::AdjustBaseRate { new_rate },
            urgency: 30,
            reason: "Low utilization — reducing borrow rate to attract borrowers",
        });
    }

    // Priority 6: Stable bull market — relax LTV slightly
    if conditions.regime == MarketRegime::Bull
        && conditions.volatility_30d < SCALE * 10 / 100
        && conditions.liquidation_frequency == 0
    {
        let new_ltv = conditions.current_ltv + 200; // +2%
        if new_ltv <= 8500 { // cap at 85%
            return Some(Proposal {
                proposal_type: ProposalType::AdjustLTV { new_ltv },
                urgency: 20,
                reason: "Stable bull market — slightly relaxing LTV for capital efficiency",
            });
        }
    }

    None // No action needed
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_emergency_pause() {
        let conditions = MarketConditions {
            utilization_rate: SCALE * 80 / 100,
            volatility_30d: SCALE * 40 / 100,
            liquidation_frequency: 15,
            regime: MarketRegime::HighVol,
            current_base_rate: SCALE * 2 / 100,
            current_ltv: 7500,
        };
        let proposal = evaluate_and_propose(&conditions).unwrap();
        assert_eq!(proposal.proposal_type, ProposalType::PauseMarket);
        assert_eq!(proposal.urgency, 100);
    }

    #[test]
    fn test_high_utilization_rate_increase() {
        let conditions = MarketConditions {
            utilization_rate: SCALE * 96 / 100,
            volatility_30d: SCALE * 15 / 100,
            liquidation_frequency: 0,
            regime: MarketRegime::Sideways,
            current_base_rate: SCALE * 2 / 100,
            current_ltv: 7500,
        };
        let proposal = evaluate_and_propose(&conditions).unwrap();
        match proposal.proposal_type {
            ProposalType::AdjustBaseRate { new_rate } => {
                assert!(new_rate > SCALE * 2 / 100);
            }
            _ => panic!("Expected rate adjustment"),
        }
    }

    #[test]
    fn test_low_utilization_rate_decrease() {
        let conditions = MarketConditions {
            utilization_rate: SCALE * 15 / 100,
            volatility_30d: SCALE * 10 / 100,
            liquidation_frequency: 0,
            regime: MarketRegime::Sideways,
            current_base_rate: SCALE * 5 / 100,
            current_ltv: 7500,
        };
        let proposal = evaluate_and_propose(&conditions).unwrap();
        match proposal.proposal_type {
            ProposalType::AdjustBaseRate { new_rate } => {
                assert!(new_rate < SCALE * 5 / 100);
            }
            _ => panic!("Expected rate decrease"),
        }
    }

    #[test]
    fn test_normal_conditions_no_proposal() {
        let conditions = MarketConditions {
            utilization_rate: SCALE * 50 / 100,
            volatility_30d: SCALE * 12 / 100,
            liquidation_frequency: 1,
            regime: MarketRegime::Sideways,
            current_base_rate: SCALE * 3 / 100,
            current_ltv: 7500,
        };
        assert!(evaluate_and_propose(&conditions).is_none());
    }

    #[test]
    fn test_bear_tightens_ltv() {
        let conditions = MarketConditions {
            utilization_rate: SCALE * 60 / 100,
            volatility_30d: SCALE * 25 / 100,
            liquidation_frequency: 3,
            regime: MarketRegime::Bear,
            current_base_rate: SCALE * 3 / 100,
            current_ltv: 7500,
        };
        let proposal = evaluate_and_propose(&conditions).unwrap();
        match proposal.proposal_type {
            ProposalType::AdjustLTV { new_ltv } => {
                assert_eq!(new_ltv, 7000); // 75% - 5% = 70%
            }
            _ => panic!("Expected LTV adjustment"),
        }
    }
}
