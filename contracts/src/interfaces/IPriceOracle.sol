// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/// @title IPriceOracle — Asset price feed interface
interface IPriceOracle {
    /// @notice Get the USD price of an asset (scaled to 1e18)
    /// @param asset The asset address
    /// @return price USD price scaled to 1e18
    function getPrice(address asset) external view returns (uint256 price);
}
