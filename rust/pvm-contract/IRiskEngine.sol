// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IRiskEngine — Interface for the PVM AI Risk Engine
/// @notice Call this from Solidity to compute credit scores on PolkaVM
interface IRiskEngine {
    /// @notice Compute a credit score using an on-chain ML decision tree
    /// @param walletAgeBlocks      Number of blocks since first activity
    /// @param totalTxCount         Total transaction count
    /// @param repaymentHistoryScore Score 0-100 (100 = perfect)
    /// @param collateralDiversity  Number of distinct collateral assets
    /// @param utilizationRatio     Current utilization, 1e18 scaled (0.5e18 = 50%)
    /// @param assetVolatility30d   30-day volatility, 1e18 scaled (0.15e18 = 15%)
    /// @param avgPositionDuration  Average position hold duration in blocks
    /// @param liquidationCount     Historical liquidation count
    /// @return tier               Risk tier: 0=A, 1=B, 2=C, 3=D
    /// @return score              Numeric score: 90, 70, 50, 30
    /// @return maxLtv             Max LTV in basis points (8000 = 80%)
    /// @return rateMultiplier     Interest rate modifier, 1e18 scaled
    /// @return liquidationBuffer  Extra safety margin in basis points
    function computeCreditScore(
        uint64 walletAgeBlocks,
        uint64 totalTxCount,
        uint8 repaymentHistoryScore,
        uint8 collateralDiversity,
        uint128 utilizationRatio,
        uint128 assetVolatility30d,
        uint64 avgPositionDuration,
        uint32 liquidationCount
    )
        external
        pure
        returns (
            uint8 tier,
            uint8 score,
            uint128 maxLtv,
            uint128 rateMultiplier,
            uint128 liquidationBuffer
        );
}
