// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IRiskEngine — Interface for PVM AI Risk Engine
/// @notice Cross-VM interface to call Rust-based risk engine on PVM
interface IRiskEngine {
    /// @notice Compute health factor for a user using 64-bit PVM math
    /// @param user The user address to check
    /// @return healthFactor Scaled to 1e18 (1e18 = 1.0)
    function computeHealthFactor(address user) external view returns (uint256 healthFactor);

    /// @notice Get AI credit score and personalized parameters for a user
    /// @param user The user address to score
    /// @return tier Risk tier (0=A, 1=B, 2=C, 3=D)
    /// @return adjustedLTV Personalized LTV in basis points (e.g., 7000 = 70%)
    /// @return rateModifier Interest rate multiplier scaled to 1e18
    function getCreditScore(address user)
        external
        view
        returns (uint8 tier, uint256 adjustedLTV, uint256 rateModifier);

    /// @notice Identify positions at risk of liquidation using predictive model
    /// @param users Array of user addresses to scan
    /// @return targets Addresses that should be liquidated
    function identifyLiquidationTargets(address[] calldata users) external view returns (address[] memory targets);

    /// @notice Get dynamic LTV for an asset based on current market conditions
    /// @param asset The asset address
    /// @return ltv Dynamic LTV in basis points
    function getDynamicLTV(address asset) external view returns (uint256 ltv);
}
