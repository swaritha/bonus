// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "./TokenVaultV2.sol";

contract TokenVaultV3 is TokenVaultV2 {
    using SafeERC20 for IERC20;

    uint256 public withdrawalDelay; 
    
    struct WithdrawalRequest {
        uint256 amount;
        uint256 requestTime;
    }
    
    mapping(address => WithdrawalRequest) public withdrawalRequests;

    event WithdrawalRequested(address indexed user, uint256 amount, uint256 requestTime);
    event WithdrawalExecuted(address indexed user, uint256 amount);
    event EmergencyWithdrawal(address indexed user, uint256 amount);
    event WithdrawalDelayUpdated(uint256 newDelay);

    function setWithdrawalDelay(uint256 _delaySeconds) external onlyRole(UPGRADER_ROLE) {
        withdrawalDelay = _delaySeconds;
        emit WithdrawalDelayUpdated(_delaySeconds);
    }

    // CHANGED: external -> public
    function withdraw(uint256 amount) public override {
        require(withdrawalDelay == 0, "Use requestWithdrawal() instead");
        super.withdraw(amount);
    }

    function requestWithdrawal(uint256 amount) external updateYield(msg.sender) {
        require(amount > 0, "Amount must be > 0");
        require(_balances[msg.sender] >= amount, "Insufficient balance");

        withdrawalRequests[msg.sender] = WithdrawalRequest({
            amount: amount,
            requestTime: block.timestamp
        });

        emit WithdrawalRequested(msg.sender, amount, block.timestamp);
    }

    function executeWithdrawal() external returns (uint256) {
        WithdrawalRequest memory request = withdrawalRequests[msg.sender];
        
        require(request.amount > 0, "No request found");
        require(block.timestamp >= request.requestTime + withdrawalDelay, "Withdrawal delay not met");
        require(_balances[msg.sender] >= request.amount, "Insufficient balance"); 

        delete withdrawalRequests[msg.sender];
        super.withdraw(request.amount);

        emit WithdrawalExecuted(msg.sender, request.amount);
        return request.amount;
    }

    function emergencyWithdraw() external whenPaused returns (uint256) {
        uint256 amount = _balances[msg.sender];
        require(amount > 0, "No funds to withdraw");

        delete withdrawalRequests[msg.sender];
        
        _balances[msg.sender] = 0;
        _totalDeposits -= amount;

        token.safeTransfer(msg.sender, amount);

        emit EmergencyWithdrawal(msg.sender, amount);
        return amount;
    }

    function getWithdrawalDelay() external view returns (uint256) {
        return withdrawalDelay;
    }

    function getWithdrawalRequest(address user) external view returns (uint256 amount, uint256 requestTime) {
        WithdrawalRequest memory req = withdrawalRequests[user];
        return (req.amount, req.requestTime);
    }

    function getImplementationVersion() external pure override returns (string memory) {
        return "V3";
    }
}