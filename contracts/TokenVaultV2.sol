// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./TokenVaultV1.sol";
import "@openzeppelin/contracts-upgradeable/utils/PausableUpgradeable.sol";

contract TokenVaultV2 is TokenVaultV1, PausableUpgradeable {
    using SafeERC20 for IERC20;

    // --- New State Variables ---
    uint256 public yieldRate; 
    mapping(address => uint256) public lastYieldTime;
    mapping(address => uint256) public accruedYield;
    // Track when V2 started so V1 users don't get 50 years of yield
    uint256 public v2InitTime; 

    event YieldClaimed(address indexed user, uint256 amount);
    event YieldRateChanged(uint256 newRate);

    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    function initializeV2() external reinitializer(2) {
        __Pausable_init();
        _grantRole(PAUSER_ROLE, msg.sender);
        v2InitTime = block.timestamp; // Set the start time for yield
    }

    modifier updateYield(address user) {
        uint256 lastTime = lastYieldTime[user];
        // If lastTime is 0, it means this is a V1 user engaging with V2 for the first time.
        // We start their clock from v2InitTime.
        if (lastTime == 0) {
            lastTime = v2InitTime;
        }

        uint256 timeDiff = block.timestamp - lastTime;
        uint256 balance = _balances[user];

        if (timeDiff > 0 && balance > 0 && yieldRate > 0) {
            // Formula: (Balance * Rate * Time) / (365 days * 10000)
            uint256 earned = (balance * yieldRate * timeDiff) / (365 days * 10000);
            accruedYield[user] += earned;
        }

        lastYieldTime[user] = block.timestamp;
        _;
    }

    function setYieldRate(uint256 _yieldRate) external onlyRole(UPGRADER_ROLE) {
        yieldRate = _yieldRate;
        emit YieldRateChanged(_yieldRate);
    }

    function pauseDeposits() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpauseDeposits() external onlyRole(PAUSER_ROLE) {
        _unpause();
    }

    // --- Core Logic Overrides ---

    function deposit(uint256 amount) public override virtual whenNotPaused updateYield(msg.sender) {
        super.deposit(amount);
    }

    function withdraw(uint256 amount) public override virtual updateYield(msg.sender) {
        super.withdraw(amount);
    }

    function claimYield() external updateYield(msg.sender) returns (uint256) {
        uint256 amount = accruedYield[msg.sender];
        require(amount > 0, "No yield to claim");

        accruedYield[msg.sender] = 0;
        token.safeTransfer(msg.sender, amount);
        
        emit YieldClaimed(msg.sender, amount);
        return amount;
    }

    function getYieldRate() external view returns (uint256) {
        return yieldRate;
    }

    function getUserYield(address user) external view returns (uint256) {
        uint256 lastTime = lastYieldTime[user];
        if (lastTime == 0) {
            lastTime = v2InitTime;
        }

        uint256 timeDiff = block.timestamp - lastTime;
        uint256 balance = _balances[user];
        
        uint256 pending = 0;
        if (timeDiff > 0 && balance > 0 && yieldRate > 0) {
            pending = (balance * yieldRate * timeDiff) / (365 days * 10000);
        }
        
        return accruedYield[user] + pending;
    }

    function isDepositsPaused() external view returns (bool) {
        return paused();
    }

    function getImplementationVersion() external pure override virtual returns (string memory) {
        return "V2";
    }
}