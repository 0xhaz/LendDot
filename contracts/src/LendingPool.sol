// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IInterestRateModel} from "./interfaces/IInterestRateModel.sol";
import {IRiskEngine} from "./interfaces/IRiskEngine.sol";
import {IPriceOracle} from "./interfaces/IPriceOracle.sol";
import {LdToken} from "./LdToken.sol";

/// @title LendingPool — Core lending protocol for LendDot
/// @notice Handles deposits, withdrawals, borrows, repayments, and liquidations
contract LendingPool is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    // --- Structs ---

    struct Market {
        bool isActive;
        IERC20 asset;
        LdToken ldToken;
        IInterestRateModel interestRateModel;
        uint256 totalSupply;
        uint256 totalBorrows;
        uint256 totalReserves;
        uint256 reserveFactor; // basis points
        uint256 collateralFactor; // LTV basis points
        uint256 liquidationThreshold; // basis points
        uint256 liquidationBonus; // basis points
        uint256 borrowIndex; // cumulative interest index (scaled 1e18)
        uint256 lastAccrualTimestamp;
    }

    struct UserPosition {
        uint256 depositAmount;
        uint256 borrowAmount;
        uint256 borrowIndex;
    }

    // --- Constants ---

    uint256 public constant SCALE = 1e18;
    uint256 public constant BASIS_POINTS = 10_000;
    uint256 public constant HEALTH_FACTOR_THRESHOLD = 1e18;
    uint256 public constant CLOSE_FACTOR = 5000; // liquidator can repay 50%

    // --- State ---

    IRiskEngine public riskEngine;
    IPriceOracle public oracle;
    address[] public marketList;
    mapping(address => Market) public markets;
    mapping(address => mapping(address => UserPosition)) public positions;

    // --- Events ---

    event MarketAdded(address indexed asset, address ldToken, uint256 collateralFactor, uint256 liquidationThreshold);
    event Deposit(address indexed user, address indexed asset, uint256 amount, uint256 ldTokensMinted);
    event Withdraw(address indexed user, address indexed asset, uint256 amount, uint256 ldTokensBurned);
    event Borrow(address indexed user, address indexed asset, uint256 amount);
    event Repay(address indexed user, address indexed asset, uint256 amount);
    event Liquidation(
        address indexed liquidator,
        address indexed user,
        address debtAsset,
        address collateralAsset,
        uint256 debtRepaid,
        uint256 collateralSeized
    );
    event InterestAccrued(address indexed asset, uint256 interestAccumulated, uint256 newBorrowIndex);
    event RiskEngineUpdated(address indexed newRiskEngine);
    event OracleUpdated(address indexed newOracle);

    // --- Errors ---

    error MarketNotActive();
    error MarketAlreadyExists();
    error InsufficientBalance();
    error InsufficientCollateral();
    error InsufficientLiquidity();
    error HealthFactorAboveThreshold();
    error ZeroAmount();
    error SelfLiquidation();

    // --- Constructor ---

    constructor(address _oracle) Ownable(msg.sender) {
        oracle = IPriceOracle(_oracle);
    }

    // --- Admin ---

    function addMarket(
        address asset,
        address interestRateModel,
        uint256 collateralFactor,
        uint256 liquidationThreshold,
        uint256 liquidationBonus,
        uint256 reserveFactor,
        string calldata ldTokenName,
        string calldata ldTokenSymbol
    ) external onlyOwner {
        if (markets[asset].isActive) revert MarketAlreadyExists();

        // On PolkaVM, inline CREATE is not supported with resolc.
        // Deploy LdToken separately and use addMarketWithLdToken instead.
        LdToken ldToken = new LdToken(ldTokenName, ldTokenSymbol, 18, address(this));

        markets[asset] = Market({
            isActive: true,
            asset: IERC20(asset),
            ldToken: ldToken,
            interestRateModel: IInterestRateModel(interestRateModel),
            totalSupply: 0,
            totalBorrows: 0,
            totalReserves: 0,
            reserveFactor: reserveFactor,
            collateralFactor: collateralFactor,
            liquidationThreshold: liquidationThreshold,
            liquidationBonus: liquidationBonus,
            borrowIndex: SCALE,
            lastAccrualTimestamp: block.timestamp
        });

        marketList.push(asset);
        emit MarketAdded(asset, address(ldToken), collateralFactor, liquidationThreshold);
    }

    /// @notice Add a market with a pre-deployed LdToken (for PolkaVM deployment)
    function addMarketWithLdToken(
        address asset,
        address interestRateModel,
        address ldTokenAddr,
        uint256 collateralFactor,
        uint256 liquidationThreshold,
        uint256 liquidationBonus,
        uint256 reserveFactor
    ) external onlyOwner {
        if (markets[asset].isActive) revert MarketAlreadyExists();

        markets[asset] = Market({
            isActive: true,
            asset: IERC20(asset),
            ldToken: LdToken(ldTokenAddr),
            interestRateModel: IInterestRateModel(interestRateModel),
            totalSupply: 0,
            totalBorrows: 0,
            totalReserves: 0,
            reserveFactor: reserveFactor,
            collateralFactor: collateralFactor,
            liquidationThreshold: liquidationThreshold,
            liquidationBonus: liquidationBonus,
            borrowIndex: SCALE,
            lastAccrualTimestamp: block.timestamp
        });

        marketList.push(asset);
        emit MarketAdded(asset, ldTokenAddr, collateralFactor, liquidationThreshold);
    }

    function setRiskEngine(address _riskEngine) external onlyOwner {
        riskEngine = IRiskEngine(_riskEngine);
        emit RiskEngineUpdated(_riskEngine);
    }

    function setOracle(address _oracle) external onlyOwner {
        oracle = IPriceOracle(_oracle);
        emit OracleUpdated(_oracle);
    }

    // --- Core Functions ---

    /// @notice Deposit assets into the lending pool, receive ldTokens
    function deposit(address asset, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Market storage market = _getActiveMarket(asset);

        _accrueInterest(market);

        market.asset.safeTransferFrom(msg.sender, address(this), amount);
        market.totalSupply += amount;
        positions[msg.sender][asset].depositAmount += amount;

        market.ldToken.mint(msg.sender, amount);

        emit Deposit(msg.sender, asset, amount, amount);
    }

    /// @notice Withdraw assets from the lending pool, burn ldTokens
    function withdraw(address asset, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Market storage market = _getActiveMarket(asset);

        _accrueInterest(market);

        UserPosition storage pos = positions[msg.sender][asset];
        if (pos.depositAmount < amount) revert InsufficientBalance();

        uint256 availableLiquidity = market.totalSupply - market.totalBorrows;
        if (amount > availableLiquidity) revert InsufficientLiquidity();

        pos.depositAmount -= amount;
        market.totalSupply -= amount;

        if (_getUserBorrowValue(msg.sender) > 0) {
            uint256 hf = _calculateHealthFactor(msg.sender);
            if (hf < HEALTH_FACTOR_THRESHOLD) revert InsufficientCollateral();
        }

        market.ldToken.burn(msg.sender, amount);
        market.asset.safeTransfer(msg.sender, amount);

        emit Withdraw(msg.sender, asset, amount, amount);
    }

    /// @notice Borrow assets against deposited collateral
    function borrow(address asset, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Market storage market = _getActiveMarket(asset);

        _accrueInterest(market);

        uint256 availableLiquidity = market.totalSupply - market.totalBorrows;
        if (amount > availableLiquidity) revert InsufficientLiquidity();

        UserPosition storage pos = positions[msg.sender][asset];
        _updateUserBorrow(pos, market);

        pos.borrowAmount += amount;
        pos.borrowIndex = market.borrowIndex;
        market.totalBorrows += amount;

        uint256 hf = _calculateHealthFactor(msg.sender);
        if (hf < HEALTH_FACTOR_THRESHOLD) revert InsufficientCollateral();

        market.asset.safeTransfer(msg.sender, amount);
        emit Borrow(msg.sender, asset, amount);
    }

    /// @notice Repay borrowed assets
    function repay(address asset, uint256 amount) external nonReentrant {
        if (amount == 0) revert ZeroAmount();
        Market storage market = _getActiveMarket(asset);

        _accrueInterest(market);

        UserPosition storage pos = positions[msg.sender][asset];
        _updateUserBorrow(pos, market);

        uint256 repayAmount = amount > pos.borrowAmount ? pos.borrowAmount : amount;

        market.asset.safeTransferFrom(msg.sender, address(this), repayAmount);
        pos.borrowAmount -= repayAmount;
        market.totalBorrows -= repayAmount;

        emit Repay(msg.sender, asset, repayAmount);
    }

    /// @notice Liquidate an undercollateralized position
    function liquidate(address user, address debtAsset, address collateralAsset) external nonReentrant {
        if (msg.sender == user) revert SelfLiquidation();

        Market storage debtMarket = _getActiveMarket(debtAsset);
        Market storage collateralMarket = _getActiveMarket(collateralAsset);

        _accrueInterest(debtMarket);
        _accrueInterest(collateralMarket);

        uint256 hf = _calculateHealthFactor(user);
        if (hf >= HEALTH_FACTOR_THRESHOLD) revert HealthFactorAboveThreshold();

        UserPosition storage debtPos = positions[user][debtAsset];
        _updateUserBorrow(debtPos, debtMarket);

        // Liquidator can repay up to CLOSE_FACTOR (50%) of the debt
        uint256 debtToRepay = (debtPos.borrowAmount * CLOSE_FACTOR) / BASIS_POINTS;

        // Convert debt value to collateral amount using oracle prices
        uint256 debtPrice = oracle.getPrice(debtAsset);
        uint256 collateralPrice = oracle.getPrice(collateralAsset);
        uint256 debtValueUSD = (debtToRepay * debtPrice) / SCALE;
        uint256 collateralToSeize =
            (debtValueUSD * SCALE * (BASIS_POINTS + collateralMarket.liquidationBonus)) / (collateralPrice * BASIS_POINTS);

        UserPosition storage collateralPos = positions[user][collateralAsset];
        if (collateralPos.depositAmount < collateralToSeize) {
            collateralToSeize = collateralPos.depositAmount;
        }

        // Execute liquidation
        debtMarket.asset.safeTransferFrom(msg.sender, address(this), debtToRepay);
        debtPos.borrowAmount -= debtToRepay;
        debtMarket.totalBorrows -= debtToRepay;

        collateralPos.depositAmount -= collateralToSeize;
        collateralMarket.totalSupply -= collateralToSeize;
        collateralMarket.ldToken.burn(user, collateralToSeize);
        collateralMarket.asset.safeTransfer(msg.sender, collateralToSeize);

        emit Liquidation(msg.sender, user, debtAsset, collateralAsset, debtToRepay, collateralToSeize);
    }

    // --- View Functions ---

    function getHealthFactor(address user) external view returns (uint256) {
        return _calculateHealthFactor(user);
    }

    function getMarketCount() external view returns (uint256) {
        return marketList.length;
    }

    function getMarketData(address asset)
        external
        view
        returns (
            uint256 totalSupply,
            uint256 totalBorrows,
            uint256 totalReserves,
            uint256 borrowIndex,
            address ldToken
        )
    {
        Market storage m = markets[asset];
        return (m.totalSupply, m.totalBorrows, m.totalReserves, m.borrowIndex, address(m.ldToken));
    }

    function getUserCollateralUSD(address user) external view returns (uint256 total) {
        uint256 len = marketList.length;
        for (uint256 i = 0; i < len; i++) {
            address asset = marketList[i];
            uint256 depositAmt = positions[user][asset].depositAmount;
            if (depositAmt > 0) {
                total += (depositAmt * oracle.getPrice(asset)) / SCALE;
            }
        }
    }

    function getUserBorrowsUSD(address user) external view returns (uint256 total) {
        uint256 len = marketList.length;
        for (uint256 i = 0; i < len; i++) {
            address asset = marketList[i];
            UserPosition storage pos = positions[user][asset];
            if (pos.borrowAmount > 0) {
                uint256 currentBorrow = _getCurrentBorrow(pos, markets[asset]);
                total += (currentBorrow * oracle.getPrice(asset)) / SCALE;
            }
        }
    }

    // --- Internal ---

    function _getActiveMarket(address asset) internal view returns (Market storage) {
        Market storage market = markets[asset];
        if (!market.isActive) revert MarketNotActive();
        return market;
    }

    function _accrueInterest(Market storage market) internal {
        uint256 elapsed = block.timestamp - market.lastAccrualTimestamp;
        if (elapsed == 0) return;

        if (market.totalBorrows > 0) {
            uint256 borrowRate = market.interestRateModel.getBorrowRate(market.totalSupply, market.totalBorrows);
            uint256 interestAccumulated = (market.totalBorrows * borrowRate * elapsed) / SCALE;

            market.totalBorrows += interestAccumulated;
            market.borrowIndex += (market.borrowIndex * borrowRate * elapsed) / SCALE;

            uint256 reserveIncrease = (interestAccumulated * market.reserveFactor) / BASIS_POINTS;
            market.totalReserves += reserveIncrease;
            market.totalSupply += interestAccumulated - reserveIncrease;

            emit InterestAccrued(address(market.asset), interestAccumulated, market.borrowIndex);
        }

        market.lastAccrualTimestamp = block.timestamp;
    }

    function _updateUserBorrow(UserPosition storage pos, Market storage market) internal {
        if (pos.borrowAmount > 0 && pos.borrowIndex > 0) {
            pos.borrowAmount = (pos.borrowAmount * market.borrowIndex) / pos.borrowIndex;
        }
        pos.borrowIndex = market.borrowIndex;
    }

    function _getCurrentBorrow(UserPosition storage pos, Market storage market) internal view returns (uint256) {
        if (pos.borrowAmount == 0 || pos.borrowIndex == 0) return 0;
        return (pos.borrowAmount * market.borrowIndex) / pos.borrowIndex;
    }

    function _calculateHealthFactor(address user) internal view returns (uint256) {
        uint256 totalCollateralValueUSD = 0;
        uint256 totalBorrowValueUSD = 0;
        uint256 len = marketList.length;

        for (uint256 i = 0; i < len; i++) {
            address asset = marketList[i];
            Market storage market = markets[asset];
            UserPosition storage pos = positions[user][asset];
            uint256 price = oracle.getPrice(asset);

            if (pos.depositAmount > 0) {
                uint256 collateralUSD = (pos.depositAmount * price) / SCALE;
                totalCollateralValueUSD += (collateralUSD * market.liquidationThreshold) / BASIS_POINTS;
            }

            if (pos.borrowAmount > 0) {
                uint256 currentBorrow = _getCurrentBorrow(pos, market);
                totalBorrowValueUSD += (currentBorrow * price) / SCALE;
            }
        }

        if (totalBorrowValueUSD == 0) return type(uint256).max;
        return (totalCollateralValueUSD * SCALE) / totalBorrowValueUSD;
    }

    function _getUserBorrowValue(address user) internal view returns (uint256 total) {
        uint256 len = marketList.length;
        for (uint256 i = 0; i < len; i++) {
            total += positions[user][marketList[i]].borrowAmount;
        }
    }
}
