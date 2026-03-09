// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {LendingPool} from "../src/LendingPool.sol";
import {InterestRateModel} from "../src/InterestRateModel.sol";
import {PriceOracle} from "../src/PriceOracle.sol";
import {ERC20Mock} from "../src/mocks/ERC20Mock.sol";

contract Deploy is Script {
    function run() external {
        vm.startBroadcast();
        address deployer = msg.sender;

        // 1. Deploy mock ERC20 tokens
        ERC20Mock dot  = new ERC20Mock("Polkadot", "DOT", 18);
        ERC20Mock usdt = new ERC20Mock("Tether USD", "USDT", 18);
        ERC20Mock usdc = new ERC20Mock("USD Coin", "USDC", 18);
        ERC20Mock weth = new ERC20Mock("Wrapped Ether", "WETH", 18);

        // 2. Deploy oracle and set prices
        PriceOracle oracle = new PriceOracle();
        oracle.setPrice(address(dot),  7e18);     // $7
        oracle.setPrice(address(usdt), 1e18);     // $1
        oracle.setPrice(address(usdc), 1e18);     // $1
        oracle.setPrice(address(weth), 2500e18);  // $2500

        // 3. Deploy interest rate models
        InterestRateModel dotRateModel    = new InterestRateModel(0.02e18, 0.04e18, 0.75e18, 0.8e18);
        InterestRateModel stableRateModel = new InterestRateModel(0.01e18, 0.03e18, 0.60e18, 0.9e18);
        InterestRateModel wethRateModel   = new InterestRateModel(0.02e18, 0.05e18, 0.80e18, 0.8e18);

        // 4. Deploy lending pool
        LendingPool pool = new LendingPool(address(oracle));

        // 5. Add markets
        //    addMarket(asset, rateModel, collateralFactor, liquidationThreshold, liquidationBonus, reserveFactor, name, symbol)
        pool.addMarket(address(dot),  address(dotRateModel),    6500, 7500, 500, 1000, "LendDot DOT",  "ldDOT");
        pool.addMarket(address(usdt), address(stableRateModel), 8000, 8500, 500, 1000, "LendDot USDT", "ldUSDT");
        pool.addMarket(address(usdc), address(stableRateModel), 8000, 8500, 500, 1000, "LendDot USDC", "ldUSDC");
        pool.addMarket(address(weth), address(wethRateModel),   7000, 8000, 500, 1000, "LendDot WETH", "ldWETH");

        // 6. Mint test tokens to deployer (1M each)
        dot.mint(deployer,  1_000_000e18);
        usdt.mint(deployer, 1_000_000e18);
        usdc.mint(deployer, 1_000_000e18);
        weth.mint(deployer, 1_000_000e18);

        vm.stopBroadcast();

        // Log all addresses for frontend integration
        console.log("=== DEPLOYED ADDRESSES ===");
        console.log("DOT:",          address(dot));
        console.log("USDT:",         address(usdt));
        console.log("USDC:",         address(usdc));
        console.log("WETH:",         address(weth));
        console.log("Oracle:",       address(oracle));
        console.log("DOT Rate:",     address(dotRateModel));
        console.log("Stable Rate:",  address(stableRateModel));
        console.log("WETH Rate:",    address(wethRateModel));
        console.log("LendingPool:",  address(pool));
        console.log("Deployer:",     deployer);
    }
}
