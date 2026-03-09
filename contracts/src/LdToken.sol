// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @title LdToken — Receipt token for LendDot deposits
/// @notice Minted 1:1 on deposit, burned on withdrawal. Value accrues via exchange rate.
contract LdToken is ERC20 {
    address public immutable lendingPool;
    uint8 private immutable _decimals;

    error OnlyLendingPool();

    modifier onlyPool() {
        if (msg.sender != lendingPool) revert OnlyLendingPool();
        _;
    }

    constructor(string memory name, string memory symbol, uint8 decimals_, address pool) ERC20(name, symbol) {
        _decimals = decimals_;
        lendingPool = pool;
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    function mint(address to, uint256 amount) external onlyPool {
        _mint(to, amount);
    }

    function burn(address from, uint256 amount) external onlyPool {
        _burn(from, amount);
    }
}
