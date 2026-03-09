// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {LendingPool} from "../src/LendingPool.sol";
import {InterestRateModel} from "../src/InterestRateModel.sol";
import {PriceOracle} from "../src/PriceOracle.sol";
import {LdToken} from "../src/LdToken.sol";
import {ERC20Mock} from "./mocks/ERC20Mock.sol";

contract LendingPoolTest is Test {
    LendingPool pool;
    InterestRateModel rateModel;
    PriceOracle oracle;
    ERC20Mock dot;
    ERC20Mock usdt;

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address liquidator = makeAddr("liquidator");

    uint256 constant INITIAL_BALANCE = 10_000e18;
    uint256 constant DOT_PRICE = 7e18;   // $7
    uint256 constant USDT_PRICE = 1e18;  // $1

    function setUp() public {
        // Deploy oracle and set prices
        oracle = new PriceOracle();
        pool = new LendingPool(address(oracle));

        // DOT rate model: base=2%, slope1=4%, slope2=75%, optimal=80%
        rateModel = new InterestRateModel(0.02e18, 0.04e18, 0.75e18, 0.8e18);

        // Deploy mock tokens
        dot = new ERC20Mock("Polkadot", "DOT", 18);
        usdt = new ERC20Mock("Tether USD", "USDT", 18);

        // Set oracle prices
        oracle.setPrice(address(dot), DOT_PRICE);
        oracle.setPrice(address(usdt), USDT_PRICE);

        // Add markets
        pool.addMarket(
            address(dot), address(rateModel),
            6500, 7500, 500, 1000,
            "LendDot DOT", "ldDOT"
        );
        pool.addMarket(
            address(usdt), address(rateModel),
            8000, 8500, 500, 1000,
            "LendDot USDT", "ldUSDT"
        );

        // Fund users
        dot.mint(alice, INITIAL_BALANCE);
        dot.mint(bob, INITIAL_BALANCE);
        usdt.mint(alice, INITIAL_BALANCE);
        usdt.mint(bob, INITIAL_BALANCE);
        usdt.mint(liquidator, INITIAL_BALANCE);

        // Approvals
        vm.prank(alice);
        dot.approve(address(pool), type(uint256).max);
        vm.prank(alice);
        usdt.approve(address(pool), type(uint256).max);
        vm.prank(bob);
        dot.approve(address(pool), type(uint256).max);
        vm.prank(bob);
        usdt.approve(address(pool), type(uint256).max);
        vm.prank(liquidator);
        usdt.approve(address(pool), type(uint256).max);
    }

    // --- Helper ---

    function _aliceDepositsDOT(uint256 amount) internal {
        vm.prank(alice);
        pool.deposit(address(dot), amount);
    }

    function _bobDepositsUSDT(uint256 amount) internal {
        vm.prank(bob);
        pool.deposit(address(usdt), amount);
    }

    function _aliceBorrowsUSDT(uint256 amount) internal {
        vm.prank(alice);
        pool.borrow(address(usdt), amount);
    }

    // =================== DEPOSIT TESTS ===================

    function test_deposit() public {
        _aliceDepositsDOT(1000e18);

        (uint256 depositAmount,,) = pool.positions(alice, address(dot));
        assertEq(depositAmount, 1000e18);
    }

    function test_deposit_mints_ldTokens() public {
        _aliceDepositsDOT(1000e18);

        (,,,,address ldTokenAddr) = pool.getMarketData(address(dot));
        assertEq(LdToken(ldTokenAddr).balanceOf(alice), 1000e18);
    }

    function test_deposit_updates_total_supply() public {
        _aliceDepositsDOT(1000e18);

        (uint256 totalSupply,,,,) = pool.getMarketData(address(dot));
        assertEq(totalSupply, 1000e18);
    }

    function test_deposit_zero_reverts() public {
        vm.prank(alice);
        vm.expectRevert(LendingPool.ZeroAmount.selector);
        pool.deposit(address(dot), 0);
    }

    function test_deposit_inactive_market_reverts() public {
        ERC20Mock fake = new ERC20Mock("Fake", "FAKE", 18);
        vm.prank(alice);
        vm.expectRevert(LendingPool.MarketNotActive.selector);
        pool.deposit(address(fake), 100e18);
    }

    // =================== WITHDRAW TESTS ===================

    function test_withdraw() public {
        _aliceDepositsDOT(1000e18);

        vm.prank(alice);
        pool.withdraw(address(dot), 500e18);

        (uint256 depositAmount,,) = pool.positions(alice, address(dot));
        assertEq(depositAmount, 500e18);
        assertEq(dot.balanceOf(alice), INITIAL_BALANCE - 500e18);
    }

    function test_withdraw_burns_ldTokens() public {
        _aliceDepositsDOT(1000e18);

        vm.prank(alice);
        pool.withdraw(address(dot), 400e18);

        (,,,,address ldTokenAddr) = pool.getMarketData(address(dot));
        assertEq(LdToken(ldTokenAddr).balanceOf(alice), 600e18);
    }

    function test_withdraw_insufficient_balance_reverts() public {
        _aliceDepositsDOT(100e18);

        vm.prank(alice);
        vm.expectRevert(LendingPool.InsufficientBalance.selector);
        pool.withdraw(address(dot), 200e18);
    }

    function test_withdraw_blocked_by_health_factor() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(3000e18);

        // Withdrawing too much DOT would drop health factor below 1.0
        vm.prank(alice);
        vm.expectRevert(LendingPool.InsufficientCollateral.selector);
        pool.withdraw(address(dot), 900e18);
    }

    // =================== BORROW TESTS ===================

    function test_borrow() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(500e18);

        (,uint256 borrowAmount,) = pool.positions(alice, address(usdt));
        assertEq(borrowAmount, 500e18);
        assertEq(usdt.balanceOf(alice), INITIAL_BALANCE + 500e18);
    }

    function test_borrow_cross_asset_health_factor() public {
        // Deposit 1000 DOT ($7,000) → borrow USDT
        // Max borrow = $7000 * 75% liq threshold = $5250 (at health factor = 1.0)
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(10_000e18);

        // Should succeed: $5000 < $5250
        _aliceBorrowsUSDT(5000e18);

        uint256 hf = pool.getHealthFactor(alice);
        // hf = (1000 * 7 * 0.75) / (5000 * 1) = 5250 / 5000 = 1.05
        assertEq(hf, 1.05e18);
    }

    function test_cannot_borrow_over_collateral() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(10_000e18);

        // Max safe borrow = $7000 * 75% = $5250
        vm.prank(alice);
        vm.expectRevert(LendingPool.InsufficientCollateral.selector);
        pool.borrow(address(usdt), 5300e18);
    }

    function test_cannot_borrow_more_than_liquidity() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(100e18);

        // Pool only has 100 USDT liquidity
        vm.prank(alice);
        vm.expectRevert(LendingPool.InsufficientLiquidity.selector);
        pool.borrow(address(usdt), 200e18);
    }

    // =================== REPAY TESTS ===================

    function test_repay_partial() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(500e18);

        vm.prank(alice);
        pool.repay(address(usdt), 300e18);

        (,uint256 borrowAmount,) = pool.positions(alice, address(usdt));
        assertEq(borrowAmount, 200e18);
    }

    function test_repay_full() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(500e18);

        vm.prank(alice);
        pool.repay(address(usdt), 500e18);

        (,uint256 borrowAmount,) = pool.positions(alice, address(usdt));
        assertEq(borrowAmount, 0);
    }

    function test_repay_excess_capped() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(500e18);

        uint256 balBefore = usdt.balanceOf(alice);

        // Repay more than owed — should cap to borrow amount
        vm.prank(alice);
        pool.repay(address(usdt), 1000e18);

        (,uint256 borrowAmount,) = pool.positions(alice, address(usdt));
        assertEq(borrowAmount, 0);
        // Only 500 should have been transferred, not 1000
        assertEq(usdt.balanceOf(alice), balBefore - 500e18);
    }

    // =================== HEALTH FACTOR TESTS ===================

    function test_health_factor_no_borrows() public {
        _aliceDepositsDOT(1000e18);
        uint256 hf = pool.getHealthFactor(alice);
        assertEq(hf, type(uint256).max);
    }

    function test_health_factor_with_price_changes() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(10_000e18);
        _aliceBorrowsUSDT(5000e18);

        // DOT price drops from $7 to $5
        oracle.setPrice(address(dot), 5e18);
        uint256 hf = pool.getHealthFactor(alice);
        // hf = (1000 * 5 * 0.75) / (5000 * 1) = 3750 / 5000 = 0.75
        assertEq(hf, 0.75e18);
    }

    // =================== LIQUIDATION TESTS ===================

    function test_liquidation() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(10_000e18);
        _aliceBorrowsUSDT(5000e18);

        // Drop DOT price to make Alice undercollateralized
        oracle.setPrice(address(dot), 5e18);
        // hf = 0.75 → liquidatable

        vm.prank(liquidator);
        pool.liquidate(alice, address(usdt), address(dot));

        // Verify debt was reduced
        (,uint256 borrowAfter,) = pool.positions(alice, address(usdt));
        assertEq(borrowAfter, 2500e18); // 50% close factor

        // Verify liquidator received collateral
        uint256 liquidatorDOT = dot.balanceOf(liquidator);
        // debtRepaid = 2500 USDT, debtValueUSD = 2500 * 1 = 2500
        // collateralToSeize = 2500 * 1.05 / 5 = 525 DOT
        assertEq(liquidatorDOT, 525e18);
    }

    function test_cannot_liquidate_healthy_position() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(500e18);

        vm.prank(liquidator);
        vm.expectRevert(LendingPool.HealthFactorAboveThreshold.selector);
        pool.liquidate(alice, address(usdt), address(dot));
    }

    function test_cannot_self_liquidate() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(10_000e18);
        _aliceBorrowsUSDT(5000e18);
        oracle.setPrice(address(dot), 5e18);

        vm.prank(alice);
        vm.expectRevert(LendingPool.SelfLiquidation.selector);
        pool.liquidate(alice, address(usdt), address(dot));
    }

    // =================== INTEREST ACCRUAL TESTS ===================

    function test_interest_accrues_over_time() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(2000e18);

        // Fast forward 365 days
        vm.warp(block.timestamp + 365 days);

        // Trigger accrual via a view call through a state-changing path
        vm.prank(alice);
        pool.repay(address(usdt), 1); // tiny repay to trigger accrual

        (uint256 totalSupply, uint256 totalBorrows,,,) = pool.getMarketData(address(usdt));

        // Borrows should have increased due to interest
        assertGt(totalBorrows, 2000e18);
        // Supply should have increased (interest distributed to suppliers)
        assertGt(totalSupply, 5000e18);
    }

    function test_borrow_index_increases() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(2000e18);

        (,,,uint256 indexBefore,) = pool.getMarketData(address(usdt));

        vm.warp(block.timestamp + 30 days);

        // Trigger accrual
        vm.prank(bob);
        pool.deposit(address(usdt), 1);

        (,,,uint256 indexAfter,) = pool.getMarketData(address(usdt));
        assertGt(indexAfter, indexBefore);
    }

    // =================== USD VALUE TESTS ===================

    function test_user_collateral_usd() public {
        _aliceDepositsDOT(1000e18);
        uint256 collateralUSD = pool.getUserCollateralUSD(alice);
        // 1000 DOT * $7 = $7000
        assertEq(collateralUSD, 7000e18);
    }

    function test_user_borrows_usd() public {
        _aliceDepositsDOT(1000e18);
        _bobDepositsUSDT(5000e18);
        _aliceBorrowsUSDT(2000e18);

        uint256 borrowsUSD = pool.getUserBorrowsUSD(alice);
        assertEq(borrowsUSD, 2000e18);
    }

    // =================== MARKET ADMIN TESTS ===================

    function test_market_count() public view {
        assertEq(pool.getMarketCount(), 2);
    }

    function test_cannot_add_duplicate_market() public {
        vm.expectRevert(LendingPool.MarketAlreadyExists.selector);
        pool.addMarket(address(dot), address(rateModel), 6500, 7500, 500, 1000, "dup", "DUP");
    }
}
