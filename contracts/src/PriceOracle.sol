// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {IPriceOracle} from "./interfaces/IPriceOracle.sol";

/// @title PriceOracle — Simple price feed for LendDot
/// @notice Owner-settable price oracle. In production, will be replaced by
///         a decentralized oracle (e.g., DIA on Polkadot or Chainlink via XCM).
contract PriceOracle is IPriceOracle, Ownable {
    /// @notice Asset address → USD price (scaled to 1e18)
    mapping(address => uint256) public prices;

    event PriceUpdated(address indexed asset, uint256 price);

    error PriceNotSet();

    constructor() Ownable(msg.sender) {}

    /// @notice Set the price of an asset
    /// @param asset The asset address
    /// @param price USD price scaled to 1e18 (e.g., 7e18 = $7.00)
    function setPrice(address asset, uint256 price) external onlyOwner {
        prices[asset] = price;
        emit PriceUpdated(asset, price);
    }

    /// @notice Batch set prices
    function setPrices(address[] calldata assets, uint256[] calldata _prices) external onlyOwner {
        for (uint256 i = 0; i < assets.length; i++) {
            prices[assets[i]] = _prices[i];
            emit PriceUpdated(assets[i], _prices[i]);
        }
    }

    /// @inheritdoc IPriceOracle
    function getPrice(address asset) external view override returns (uint256) {
        uint256 price = prices[asset];
        if (price == 0) revert PriceNotSet();
        return price;
    }
}
