// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Test} from "forge-std/Test.sol";
import {LendingPool} from "../src/LendingPool.sol";
import {InterestRateModel} from "../src/InterestRateModel.sol";
import {PriceOracle} from "../src/PriceOracle.sol";
import {LdToken} from "../src/LdToken.sol";
import {ERC20Mock} from "./mocks/ERC20Mock.sol";

/// @notice Advanced edge-case and fuzz tests for LendingPool
contract LendingPoolAdvancedTest is Test {
    LendingPool pool;
    InterestRateModel rateModel;
    PriceOracle oracle;
    ERC20Mock dot;
    ERC20Mock usdt;
    ERC20Mock weth;

    address alice = makeAddr("alice");
    address bob = makeAddr("bob");
    address carol = makeAddr("carol");
    address liquidator = makeAddr("liquidator");

    uint256 constant INITIAL_BALANCE = 100_000e18;
    uint256 constant DOT_PRICE = 7e18;
    uint256 constant USDT_PRICE = 1e18;
    uint256 constant WETH_PRICE = 3500e18;

    function setUp() public {
        oracle = new PriceOracle();
        pool = new LendingPool(address(oracle));
        rateModel = new InterestRateModel(0.02e18, 0.04e18, 0.75e18, 0.8e18);

        dot = new ERC20Mock("Polkadot", "DOT", 18);
        usdt = new ERC20Mock("Tether USD", "USDT", 18);
        weth = new ERC20Mock("Wrapped Ether", "WETH", 18);

        oracle.setPrice(address(dot), DOT_PRICE);
        oracle.setPrice(address(usdt), USDT_PRICE);
        oracle.setPrice(address(weth), WETH_PRICE);

        pool.addMarket(address(dot), address(rateModel), 6500, 7500, 500, 1000, "ldDOT", "ldDOT");
        pool.addMarket(address(usdt), address(rateModel), 8000, 8500, 500, 1000, "ldUSDT", "ldUSDT");
        pool.addMarket(address(weth), address(rateModel), 7000, 8000, 500, 1000, "ldWETH", "ldWETH");

        address[] memory users = new address[](4);
        users[0] = alice;
        users[1] = bob;
        users[2] = carol;
        users[3] = liquidator;

        for (uint256 i = 0; i < users.length; i++) {
            dot.mint(users[i], INITIAL_BALANCE);
            usdt.mint(users[i], INITIAL_BALANCE);
            weth.mint(users[i], INITIAL_BALANCE);

            vm.startPrank(users[i]);
            dot.approve(address(pool), type(uint256).max);
            usdt.approve(address(pool), type(uint256).max);
            weth.approve(address(pool), type(uint256).max);
            vm.stopPrank();
        }
    }

    // =================== MULTI-USER CONCURRENT TESTS ===================

    function test_multi_user_deposits() public {
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18);
        vm.prank(bob);
        pool.deposit(address(dot), 2000e18);
        vm.prank(carol);
        pool.deposit(address(dot), 500e18);

        (uint256 totalSupply,,,,) = pool.getMarketData(address(dot));
        assertEq(totalSupply, 3500e18);
    }

    function test_multi_user_borrows_same_pool() public {
        // Supply liquidity
        vm.prank(bob);
        pool.deposit(address(usdt), 50_000e18);

        // Multiple users borrow
        vm.prank(alice);
        pool.deposit(address(dot), 5000e18);
        vm.prank(alice);
        pool.borrow(address(usdt), 5000e18);

        vm.prank(carol);
        pool.deposit(address(weth), 10e18);
        vm.prank(carol);
        pool.borrow(address(usdt), 10000e18);

        (, uint256 totalBorrows,,,) = pool.getMarketData(address(usdt));
        assertEq(totalBorrows, 15000e18);
    }

    // =================== EXACT HF BOUNDARY TESTS ===================

    function test_liquidation_at_exact_boundary() public {
        // Setup: deposit DOT, borrow USDT near max
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 50_000e18);

        // Max borrow at HF=1.0: 1000 DOT * $7 * 75% threshold / $1 = 5250 USDT
        // Borrow exactly 5250 → HF = 1.0
        vm.prank(alice);
        pool.borrow(address(usdt), 5250e18);

        uint256 hf = pool.getHealthFactor(alice);
        assertEq(hf, 1e18); // exactly 1.0

        // Should NOT be liquidatable at HF = 1.0 (needs < 1.0)
        vm.prank(liquidator);
        vm.expectRevert(LendingPool.HealthFactorAboveThreshold.selector);
        pool.liquidate(alice, address(usdt), address(dot));
    }

    function test_liquidation_just_below_threshold() public {
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 50_000e18);
        vm.prank(alice);
        pool.borrow(address(usdt), 5000e18);

        // Drop DOT price slightly to push HF below 1.0
        // HF = (1000 * price * 0.75) / 5000
        // For HF < 1.0: 750 * price < 5000 → price < 6.667
        oracle.setPrice(address(dot), 6.66e18);

        uint256 hf = pool.getHealthFactor(alice);
        assertLt(hf, 1e18);

        // Now liquidation should succeed
        vm.prank(liquidator);
        pool.liquidate(alice, address(usdt), address(dot));

        (, uint256 borrowAfter,) = pool.positions(alice, address(usdt));
        assertEq(borrowAfter, 2500e18); // 50% close factor
    }

    // =================== DUST AMOUNT TESTS ===================

    function test_deposit_dust_amount() public {
        vm.prank(alice);
        pool.deposit(address(dot), 1); // 1 wei

        (uint256 depositAmount,,) = pool.positions(alice, address(dot));
        assertEq(depositAmount, 1);
    }

    function test_borrow_dust_amount() public {
        vm.prank(alice);
        pool.deposit(address(dot), 10_000e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 10_000e18);

        vm.prank(alice);
        pool.borrow(address(usdt), 1); // 1 wei borrow

        (, uint256 borrowAmount,) = pool.positions(alice, address(usdt));
        assertEq(borrowAmount, 1);
    }

    function test_repay_dust_amount() public {
        vm.prank(alice);
        pool.deposit(address(dot), 10_000e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 10_000e18);
        vm.prank(alice);
        pool.borrow(address(usdt), 1000e18);

        vm.prank(alice);
        pool.repay(address(usdt), 1); // repay 1 wei

        (, uint256 borrowAmount,) = pool.positions(alice, address(usdt));
        assertEq(borrowAmount, 1000e18 - 1);
    }

    // =================== MULTI-COLLATERAL TESTS ===================

    function test_multi_collateral_health_factor() public {
        // Deposit both DOT and WETH as collateral
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18); // $7,000
        vm.prank(alice);
        pool.deposit(address(weth), 1e18); // $3,500

        vm.prank(bob);
        pool.deposit(address(usdt), 50_000e18);

        // Total collateral = $7000*0.75 + $3500*0.80 = $5250 + $2800 = $8050
        // Borrow $8000 → HF = $8050 / $8000 = 1.00625
        vm.prank(alice);
        pool.borrow(address(usdt), 8000e18);

        uint256 hf = pool.getHealthFactor(alice);
        assertGt(hf, 1e18);
        assertLt(hf, 1.01e18);

        uint256 collateralUSD = pool.getUserCollateralUSD(alice);
        assertEq(collateralUSD, 10_500e18); // 7000 + 3500
    }

    // =================== INTEREST ACCRUAL EDGE CASES ===================

    function test_interest_accrual_no_borrows_noop() public {
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18);

        vm.warp(block.timestamp + 365 days);

        // Deposit 1 more to trigger accrual
        vm.prank(alice);
        pool.deposit(address(dot), 1);

        (uint256 totalSupply, uint256 totalBorrows,,,) = pool.getMarketData(address(dot));
        // No borrows → no interest → supply unchanged (just +1 wei from new deposit)
        assertEq(totalSupply, 1000e18 + 1);
        assertEq(totalBorrows, 0);
    }

    function test_interest_accrual_30_days() public {
        vm.prank(alice);
        pool.deposit(address(dot), 10_000e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 50_000e18);
        vm.prank(alice);
        pool.borrow(address(usdt), 10_000e18);

        vm.warp(block.timestamp + 30 days);

        // Trigger accrual
        vm.prank(alice);
        pool.repay(address(usdt), 1);

        (, uint256 totalBorrows,,,) = pool.getMarketData(address(usdt));
        // Borrows should increase modestly over 30 days
        assertGt(totalBorrows, 10_000e18);
        // But not absurdly (< 1% per month at low util)
        assertLt(totalBorrows, 10_100e18);
    }

    // =================== ORACLE PRICE CHANGE TESTS ===================

    function test_collateral_value_updates_with_price() public {
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18);

        assertEq(pool.getUserCollateralUSD(alice), 7000e18);

        // DOT price doubles
        oracle.setPrice(address(dot), 14e18);
        assertEq(pool.getUserCollateralUSD(alice), 14_000e18);

        // DOT price drops to $1
        oracle.setPrice(address(dot), 1e18);
        assertEq(pool.getUserCollateralUSD(alice), 1000e18);
    }

    function test_cascading_liquidation_from_price_crash() public {
        // Alice and Carol both borrow against DOT
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18);
        vm.prank(carol);
        pool.deposit(address(dot), 500e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 50_000e18);

        vm.prank(alice);
        pool.borrow(address(usdt), 4000e18);
        vm.prank(carol);
        pool.borrow(address(usdt), 2000e18);

        // DOT crashes to $4
        oracle.setPrice(address(dot), 4e18);

        // Both should be liquidatable
        assertLt(pool.getHealthFactor(alice), 1e18);
        assertLt(pool.getHealthFactor(carol), 1e18);

        // Liquidate Alice
        vm.prank(liquidator);
        pool.liquidate(alice, address(usdt), address(dot));

        // Liquidate Carol
        vm.prank(liquidator);
        pool.liquidate(carol, address(usdt), address(dot));

        // Both debts reduced
        (, uint256 aliceBorrow,) = pool.positions(alice, address(usdt));
        (, uint256 carolBorrow,) = pool.positions(carol, address(usdt));
        assertEq(aliceBorrow, 2000e18);
        assertEq(carolBorrow, 1000e18);
    }

    // =================== WITHDRAW BLOCKED TESTS ===================

    function test_cannot_withdraw_all_when_borrowed() public {
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 10_000e18);
        vm.prank(alice);
        pool.borrow(address(usdt), 100e18);

        // Try to withdraw all DOT — should fail (health factor would go to 0)
        vm.prank(alice);
        vm.expectRevert(LendingPool.InsufficientCollateral.selector);
        pool.withdraw(address(dot), 1000e18);
    }

    function test_partial_withdraw_while_borrowed() public {
        vm.prank(alice);
        pool.deposit(address(dot), 1000e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 10_000e18);
        vm.prank(alice);
        pool.borrow(address(usdt), 100e18);

        // Withdraw a small amount — should succeed (HF still > 1)
        vm.prank(alice);
        pool.withdraw(address(dot), 100e18);

        // HF = (900 * 7 * 0.75) / (100 * 1) = 4725/100 = 47.25
        uint256 hf = pool.getHealthFactor(alice);
        assertGt(hf, 40e18);
    }

    // =================== LIQUIDITY CHECK TESTS ===================

    function test_cannot_borrow_all_pool_liquidity() public {
        vm.prank(alice);
        pool.deposit(address(dot), 10_000e18);
        vm.prank(bob);
        pool.deposit(address(usdt), 1000e18);

        // Try borrow all USDT liquidity + 1
        vm.prank(alice);
        vm.expectRevert(LendingPool.InsufficientLiquidity.selector);
        pool.borrow(address(usdt), 1001e18);
    }

    function test_cannot_withdraw_when_no_liquidity() public {
        // Alice deposits, then it's all borrowed
        vm.prank(alice);
        pool.deposit(address(usdt), 1000e18);
        vm.prank(bob);
        pool.deposit(address(dot), 10_000e18);
        vm.prank(bob);
        pool.borrow(address(usdt), 1000e18);

        // Alice can't withdraw — no USDT liquidity left
        vm.prank(alice);
        vm.expectRevert(LendingPool.InsufficientLiquidity.selector);
        pool.withdraw(address(usdt), 1000e18);
    }

    // =================== FUZZ TESTS ===================

    function testFuzz_deposit_withdraw_roundtrip(uint256 amount) public {
        amount = bound(amount, 1, INITIAL_BALANCE);

        vm.prank(alice);
        pool.deposit(address(dot), amount);

        (uint256 depositAmount,,) = pool.positions(alice, address(dot));
        assertEq(depositAmount, amount);

        vm.prank(alice);
        pool.withdraw(address(dot), amount);

        (depositAmount,,) = pool.positions(alice, address(dot));
        assertEq(depositAmount, 0);
        assertEq(dot.balanceOf(alice), INITIAL_BALANCE);
    }

    function testFuzz_borrow_repay_roundtrip(uint256 borrowAmt) public {
        vm.prank(alice);
        pool.deposit(address(dot), 10_000e18); // $70,000 collateral
        vm.prank(bob);
        pool.deposit(address(usdt), 50_000e18);

        // Max borrow = $70000 * 75% = $52500
        borrowAmt = bound(borrowAmt, 1, 50_000e18);

        vm.prank(alice);
        pool.borrow(address(usdt), borrowAmt);

        vm.prank(alice);
        pool.repay(address(usdt), borrowAmt);

        (, uint256 borrow,) = pool.positions(alice, address(usdt));
        assertEq(borrow, 0);
    }

    function testFuzz_health_factor_always_positive(uint256 depositAmt, uint256 borrowAmt) public {
        depositAmt = bound(depositAmt, 100e18, INITIAL_BALANCE);
        // Max safe borrow at 75% LTV: deposit * price * 0.75
        uint256 maxSafeBorrow = (depositAmt * 7 * 7500) / (10_000); // price $7, LTV 75%
        // Also cap at pool liquidity (Bob's deposit)
        uint256 maxBorrow = maxSafeBorrow < INITIAL_BALANCE ? maxSafeBorrow : INITIAL_BALANCE;
        borrowAmt = bound(borrowAmt, 1, maxBorrow);

        vm.prank(alice);
        pool.deposit(address(dot), depositAmt);
        vm.prank(bob);
        pool.deposit(address(usdt), INITIAL_BALANCE);

        vm.prank(alice);
        pool.borrow(address(usdt), borrowAmt);

        uint256 hf = pool.getHealthFactor(alice);
        assertGe(hf, 1e18, "Health factor should be >= 1.0 after valid borrow");
    }

    // =================== ADMIN TESTS ===================

    function test_only_owner_can_add_market() public {
        ERC20Mock newToken = new ERC20Mock("New", "NEW", 18);
        oracle.setPrice(address(newToken), 1e18);

        vm.prank(alice);
        vm.expectRevert();
        pool.addMarket(address(newToken), address(rateModel), 7000, 8000, 500, 1000, "ldNEW", "ldNEW");
    }

    function test_only_owner_can_set_oracle() public {
        vm.prank(alice);
        vm.expectRevert();
        pool.setOracle(address(1));
    }

    function test_only_owner_can_set_risk_engine() public {
        vm.prank(alice);
        vm.expectRevert();
        pool.setRiskEngine(address(1));
    }
}
