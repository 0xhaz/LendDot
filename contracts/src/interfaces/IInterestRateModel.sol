// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IInterestRateModel — Interest rate calculation interface
interface IInterestRateModel {
    /// @notice Calculate the current borrow rate per second
    /// @param totalSupply Total supplied assets
    /// @param totalBorrows Total borrowed assets
    /// @return borrowRate Rate per second scaled to 1e18
    function getBorrowRate(uint256 totalSupply, uint256 totalBorrows) external view returns (uint256 borrowRate);

    /// @notice Calculate the current supply rate per second
    /// @param totalSupply Total supplied assets
    /// @param totalBorrows Total borrowed assets
    /// @param reserveFactor Reserve factor in basis points
    /// @return supplyRate Rate per second scaled to 1e18
    function getSupplyRate(uint256 totalSupply, uint256 totalBorrows, uint256 reserveFactor)
        external
        view
        returns (uint256 supplyRate);
}
