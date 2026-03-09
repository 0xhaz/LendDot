// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {InterestRateModel} from "../src/InterestRateModel.sol";

contract InterestRateModelTest is Test {
    InterestRateModel model;
    uint256 constant SCALE = 1e18;
    uint256 constant SECONDS_PER_YEAR = 365 days;

    function setUp() public {
        // DOT-style: base=2%, slope1=4%, slope2=75%, optimal=80%
        model = new InterestRateModel(0.02e18, 0.04e18, 0.75e18, 0.8e18);
    }

    // --- Utilization Tests ---

    function test_utilization_zero_supply() public view {
        assertEq(model.getUtilization(0, 0), 0);
    }

    function test_utilization_zero_borrows() public view {
        assertEq(model.getUtilization(1000e18, 0), 0);
    }

    function test_utilization_50_percent() public view {
        assertEq(model.getUtilization(1000e18, 500e18), 0.5e18);
    }

    function test_utilization_100_percent() public view {
        assertEq(model.getUtilization(1000e18, 1000e18), SCALE);
    }

    // --- Borrow Rate Tests ---

    function test_borrow_rate_at_zero_util() public view {
        uint256 rate = model.getBorrowRate(1000e18, 0);
        // rate = baseRate / seconds_per_year = 0.02e18 / 31536000
        assertEq(rate, 0.02e18 / SECONDS_PER_YEAR);
    }

    function test_borrow_rate_at_optimal() public view {
        // util = 80%, rate = base + slope1 = 2% + 4% = 6%
        uint256 rate = model.getBorrowRate(1000e18, 800e18);
        uint256 expectedAnnual = 0.02e18 + 0.04e18; // 6%
        assertEq(rate, expectedAnnual / SECONDS_PER_YEAR);
    }

    function test_borrow_rate_above_optimal() public view {
        // util = 90%, excess = 10%, maxExcess = 20%
        // rate = base + slope1 + (10%/20%) * slope2 = 2% + 4% + 37.5% = 43.5%
        uint256 rate = model.getBorrowRate(1000e18, 900e18);
        uint256 expectedAnnual = 0.02e18 + 0.04e18 + (0.75e18 / 2);
        assertEq(rate, expectedAnnual / SECONDS_PER_YEAR);
    }

    function test_borrow_rate_at_100_percent() public view {
        // rate = base + slope1 + slope2 = 2% + 4% + 75% = 81%
        uint256 rate = model.getBorrowRate(1000e18, 1000e18);
        uint256 expectedAnnual = 0.02e18 + 0.04e18 + 0.75e18;
        assertEq(rate, expectedAnnual / SECONDS_PER_YEAR);
    }

    function test_rate_monotonically_increases() public view {
        uint256 prevRate = 0;
        for (uint256 util = 0; util <= 100; util += 5) {
            uint256 borrows = (1000e18 * util) / 100;
            uint256 rate = model.getBorrowRate(1000e18, borrows);
            assertGe(rate, prevRate, "Rate should increase with utilization");
            prevRate = rate;
        }
    }

    // --- Supply Rate Tests ---

    function test_supply_rate_zero_borrows() public view {
        uint256 rate = model.getSupplyRate(1000e18, 0, 1000);
        assertEq(rate, 0);
    }

    function test_supply_rate_less_than_borrow_rate() public view {
        uint256 borrowRate = model.getBorrowRate(1000e18, 500e18);
        uint256 supplyRate = model.getSupplyRate(1000e18, 500e18, 1000);
        assertLt(supplyRate, borrowRate, "Supply rate should be less than borrow rate");
    }

    function test_supply_rate_decreases_with_higher_reserves() public view {
        uint256 lowReserve = model.getSupplyRate(1000e18, 500e18, 500);
        uint256 highReserve = model.getSupplyRate(1000e18, 500e18, 2000);
        assertGt(lowReserve, highReserve, "Higher reserve factor should reduce supply rate");
    }

    // --- Fuzz Tests ---

    function testFuzz_utilization_bounded(uint256 supply, uint256 borrows) public view {
        supply = bound(supply, 1, type(uint128).max);
        borrows = bound(borrows, 0, supply);
        uint256 util = model.getUtilization(supply, borrows);
        assertLe(util, SCALE, "Utilization should not exceed 100%");
    }

    function testFuzz_borrow_rate_nonzero_with_supply(uint256 supply, uint256 borrows) public view {
        supply = bound(supply, 1e18, type(uint128).max);
        borrows = bound(borrows, 0, supply);
        uint256 rate = model.getBorrowRate(supply, borrows);
        // Base rate is nonzero, so rate should always be > 0
        assertGt(rate, 0, "Borrow rate should be positive");
    }
}
