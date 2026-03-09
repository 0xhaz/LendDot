// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IInterestRateModel} from "./interfaces/IInterestRateModel.sol";

/// @title InterestRateModel — Dual-slope interest rate model
/// @notice Calculates borrow and supply rates based on utilization
contract InterestRateModel is IInterestRateModel {
    uint256 public constant SECONDS_PER_YEAR = 365 days;
    uint256 public constant SCALE = 1e18;
    uint256 public constant BASIS_POINTS = 10_000;

    /// @notice Base borrow rate per year (scaled to 1e18)
    uint256 public immutable baseRatePerYear;

    /// @notice Slope of rate increase before optimal utilization
    uint256 public immutable slope1;

    /// @notice Slope of rate increase after optimal utilization
    uint256 public immutable slope2;

    /// @notice Optimal utilization point (scaled to 1e18, e.g., 0.8e18 = 80%)
    uint256 public immutable optimalUtilization;

    constructor(uint256 _baseRatePerYear, uint256 _slope1, uint256 _slope2, uint256 _optimalUtilization) {
        baseRatePerYear = _baseRatePerYear;
        slope1 = _slope1;
        slope2 = _slope2;
        optimalUtilization = _optimalUtilization;
    }

    /// @notice Calculate utilization rate
    function getUtilization(uint256 totalSupply, uint256 totalBorrows) public pure returns (uint256) {
        if (totalSupply == 0) return 0;
        return (totalBorrows * SCALE) / totalSupply;
    }

    /// @inheritdoc IInterestRateModel
    function getBorrowRate(uint256 totalSupply, uint256 totalBorrows) external view override returns (uint256) {
        uint256 utilization = getUtilization(totalSupply, totalBorrows);
        uint256 annualRate;

        if (utilization <= optimalUtilization) {
            // Below optimal: baseRate + (utilization / optimalUtil) * slope1
            annualRate = baseRatePerYear + (utilization * slope1) / optimalUtilization;
        } else {
            // Above optimal: baseRate + slope1 + ((util - optimal) / (1 - optimal)) * slope2
            uint256 excessUtilization = utilization - optimalUtilization;
            uint256 maxExcess = SCALE - optimalUtilization;
            annualRate = baseRatePerYear + slope1 + (excessUtilization * slope2) / maxExcess;
        }

        // Convert annual rate to per-second rate
        return annualRate / SECONDS_PER_YEAR;
    }

    /// @inheritdoc IInterestRateModel
    function getSupplyRate(uint256 totalSupply, uint256 totalBorrows, uint256 reserveFactor)
        external
        view
        override
        returns (uint256)
    {
        uint256 borrowRate = this.getBorrowRate(totalSupply, totalBorrows);
        uint256 utilization = getUtilization(totalSupply, totalBorrows);
        // supplyRate = borrowRate * utilization * (1 - reserveFactor)
        return (borrowRate * utilization * (BASIS_POINTS - reserveFactor)) / (SCALE * BASIS_POINTS);
    }
}
