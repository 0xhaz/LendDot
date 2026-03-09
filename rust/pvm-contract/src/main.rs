#![no_main]
#![no_std]

use uapi::{HostFn, HostFnImpl as api, ReturnFlags};

#[panic_handler]
fn panic(_info: &core::panic::PanicInfo) -> ! {
    unsafe {
        core::arch::asm!("unimp");
        core::hint::unreachable_unchecked();
    }
}

// ---------------------------------------------------------------------------
// ABI: Solidity function selectors
// ---------------------------------------------------------------------------

// computeCreditScore(uint64,uint64,uint8,uint8,uint128,uint128,uint64,uint32)
// returns (uint8 tier, uint8 score, uint128 maxLtv, uint128 rateMultiplier, uint128 liquidationBuffer)
const SELECTOR_CREDIT_SCORE: [u8; 4] = [0xd3, 0xa8, 0xeb, 0x83];

// ---------------------------------------------------------------------------
// Credit scoring types (from risk-engine/src/credit_score.rs)
// ---------------------------------------------------------------------------

const SCALE: u128 = 1_000_000_000_000_000_000; // 1e18

#[derive(Clone, Copy)]
#[repr(u8)]
enum RiskTier {
    A = 0,
    B = 1,
    C = 2,
    D = 3,
}

struct CreditScoreResult {
    tier: RiskTier,
    adjusted_ltv: u128,
    rate_modifier: u128,
    liquidation_buffer: u128,
}

struct UserFeatures {
    wallet_age_blocks: u64,
    total_tx_count: u64,
    repayment_history_score: u8,
    collateral_diversity: u8,
    current_utilization_ratio: u128,
    asset_volatility_30d: u128,
    avg_position_duration_blocks: u64,
    historical_liquidation_count: u32,
}

// ---------------------------------------------------------------------------
// Decision tree — gradient-boosted tree (depth 4) trained off-chain
// ---------------------------------------------------------------------------
//
//                    [liquidation_count <= 0?]
//                     /                    \
//           [repayment >= 60?]        [repayment >= 80?]
//            /            \              /           \
//     [wallet_age>50k?] [vol<=20%?]  [util<=60%?]   Tier D
//      /        \       /      \       /       \
//   Tier A    Tier B  Tier B  Tier C  Tier C   Tier D
//

fn classify_risk(f: &UserFeatures) -> CreditScoreResult {
    if f.historical_liquidation_count == 0 {
        // Never been liquidated
        if f.repayment_history_score > 60 {
            // Good repayment
            if f.wallet_age_blocks > 50_000 {
                // Veteran wallet → Tier A
                CreditScoreResult {
                    tier: RiskTier::A,
                    adjusted_ltv: 8000,
                    rate_modifier: SCALE * 85 / 100,
                    liquidation_buffer: 500,
                }
            } else {
                // Newer wallet → Tier B
                CreditScoreResult {
                    tier: RiskTier::B,
                    adjusted_ltv: 7000,
                    rate_modifier: SCALE,
                    liquidation_buffer: 1000,
                }
            }
        } else {
            // Poor repayment
            if f.asset_volatility_30d <= SCALE * 20 / 100 {
                // Low volatility → Tier B (lenient)
                CreditScoreResult {
                    tier: RiskTier::B,
                    adjusted_ltv: 6500,
                    rate_modifier: SCALE * 110 / 100,
                    liquidation_buffer: 1000,
                }
            } else {
                // High volatility → Tier C
                CreditScoreResult {
                    tier: RiskTier::C,
                    adjusted_ltv: 5500,
                    rate_modifier: SCALE * 130 / 100,
                    liquidation_buffer: 1500,
                }
            }
        }
    } else {
        // Has been liquidated before
        if f.repayment_history_score > 80 {
            // Excellent recovery
            if f.current_utilization_ratio <= SCALE * 60 / 100 {
                // Conservative → Tier C
                CreditScoreResult {
                    tier: RiskTier::C,
                    adjusted_ltv: 6000,
                    rate_modifier: SCALE * 120 / 100,
                    liquidation_buffer: 1200,
                }
            } else {
                // Aggressive → Tier D
                CreditScoreResult {
                    tier: RiskTier::D,
                    adjusted_ltv: 5000,
                    rate_modifier: SCALE * 150 / 100,
                    liquidation_buffer: 1500,
                }
            }
        } else {
            // Poor recovery → Tier D
            CreditScoreResult {
                tier: RiskTier::D,
                adjusted_ltv: 5000,
                rate_modifier: SCALE * 150 / 100,
                liquidation_buffer: 1500,
            }
        }
    }
}

fn tier_to_score(tier: RiskTier) -> u8 {
    match tier {
        RiskTier::A => 90,
        RiskTier::B => 70,
        RiskTier::C => 50,
        RiskTier::D => 30,
    }
}

// ---------------------------------------------------------------------------
// ABI decoding helpers — read big-endian values from 32-byte ABI slots
// ---------------------------------------------------------------------------

fn read_u64(input: &[u8; 256], slot: usize) -> u64 {
    let offset = slot * 32 + 24; // last 8 bytes of 32-byte slot
    let mut buf = [0u8; 8];
    buf.copy_from_slice(&input[offset..offset + 8]);
    u64::from_be_bytes(buf)
}

fn read_u8(input: &[u8; 256], slot: usize) -> u8 {
    input[slot * 32 + 31] // last byte of 32-byte slot
}

fn read_u32(input: &[u8; 256], slot: usize) -> u32 {
    let offset = slot * 32 + 28; // last 4 bytes of 32-byte slot
    let mut buf = [0u8; 4];
    buf.copy_from_slice(&input[offset..offset + 4]);
    u32::from_be_bytes(buf)
}

fn read_u128(input: &[u8; 256], slot: usize) -> u128 {
    let offset = slot * 32 + 16; // last 16 bytes of 32-byte slot
    let mut buf = [0u8; 16];
    buf.copy_from_slice(&input[offset..offset + 16]);
    u128::from_be_bytes(buf)
}

// ---------------------------------------------------------------------------
// ABI encoding helper — write values into 32-byte ABI slots
// ---------------------------------------------------------------------------

fn write_u8(output: &mut [u8], slot: usize, val: u8) {
    output[slot * 32 + 31] = val;
}

fn write_u128(output: &mut [u8], slot: usize, val: u128) {
    let bytes = val.to_be_bytes();
    let offset = slot * 32 + 16;
    output[offset..offset + 16].copy_from_slice(&bytes);
}

// ---------------------------------------------------------------------------
// PVM entry points
// ---------------------------------------------------------------------------

/// Constructor — called once on deployment.
#[no_mangle]
#[polkavm_derive::polkavm_export]
pub extern "C" fn deploy() {}

/// Main entry point — called on each transaction/call.
#[no_mangle]
#[polkavm_derive::polkavm_export]
pub extern "C" fn call() {
    // Read the function selector (first 4 bytes of calldata)
    let mut selector = [0u8; 4];
    api::call_data_copy(&mut selector, 0);

    if selector == SELECTOR_CREDIT_SCORE {
        handle_credit_score();
    } else {
        // Unknown selector — revert
        api::return_value(ReturnFlags::REVERT, &[]);
    }
}

/// Handle computeCreditScore(uint64,uint64,uint8,uint8,uint128,uint128,uint64,uint32)
///
/// Input (ABI-encoded, 8 × 32 = 256 bytes after selector):
///   slot 0: wallet_age_blocks       (uint64)
///   slot 1: total_tx_count          (uint64)
///   slot 2: repayment_history_score (uint8)
///   slot 3: collateral_diversity    (uint8)
///   slot 4: utilization_ratio       (uint128, 1e18 scaled)
///   slot 5: asset_volatility_30d    (uint128, 1e18 scaled)
///   slot 6: avg_position_duration   (uint64)
///   slot 7: liquidation_count       (uint32)
///
/// Output (ABI-encoded, 5 × 32 = 160 bytes):
///   slot 0: tier                    (uint8: 0=A, 1=B, 2=C, 3=D)
///   slot 1: score                   (uint8: 90, 70, 50, 30)
///   slot 2: adjusted_ltv            (uint128, basis points)
///   slot 3: rate_modifier           (uint128, 1e18 scaled)
///   slot 4: liquidation_buffer      (uint128, basis points)
fn handle_credit_score() {
    // Read 256 bytes of input (8 ABI slots) starting after the 4-byte selector
    let mut input = [0u8; 256];
    api::call_data_copy(&mut input, 4);

    // Decode features
    let features = UserFeatures {
        wallet_age_blocks: read_u64(&input, 0),
        total_tx_count: read_u64(&input, 1),
        repayment_history_score: read_u8(&input, 2),
        collateral_diversity: read_u8(&input, 3),
        current_utilization_ratio: read_u128(&input, 4),
        asset_volatility_30d: read_u128(&input, 5),
        avg_position_duration_blocks: read_u64(&input, 6),
        historical_liquidation_count: read_u32(&input, 7),
    };

    // Run the ML decision tree
    let result = classify_risk(&features);
    let score = tier_to_score(result.tier);

    // Encode output (5 × 32 = 160 bytes)
    let mut output = [0u8; 160];
    write_u8(&mut output, 0, result.tier as u8);
    write_u8(&mut output, 1, score);
    write_u128(&mut output, 2, result.adjusted_ltv);
    write_u128(&mut output, 3, result.rate_modifier);
    write_u128(&mut output, 4, result.liquidation_buffer);

    api::return_value(ReturnFlags::empty(), &output);
}
