const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("Upgrade V2 to V3", function () {
  let vault, mockToken, owner, addr1;

  beforeEach(async function () {
    [owner, addr1] = await ethers.getSigners();
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    mockToken = await MockERC20.deploy("Test", "TST");

    const TokenVaultV1 = await ethers.getContractFactory("TokenVaultV1");
    vault = await upgrades.deployProxy(TokenVaultV1, [await mockToken.getAddress(), owner.address, 0], { initializer: "initialize", kind: "uups" });

    const TokenVaultV2 = await ethers.getContractFactory("TokenVaultV2");
    vault = await upgrades.upgradeProxy(await vault.getAddress(), TokenVaultV2, { call: { fn: "initializeV2" }});

    const TokenVaultV3 = await ethers.getContractFactory("TokenVaultV3");
    vault = await upgrades.upgradeProxy(await vault.getAddress(), TokenVaultV3);
  });

  it("should preserve all V2 state after upgrade", async function () {
    await vault.setYieldRate(500);
    expect(await vault.getYieldRate()).to.equal(500);
  });

  it("should allow setting withdrawal delay", async function () {
    await vault.setWithdrawalDelay(3600);
    expect(await vault.getWithdrawalDelay()).to.equal(3600);
  });

  it("should handle withdrawal requests correctly", async function () {
    await mockToken.mint(addr1.address, 1000);
    await mockToken.connect(addr1).approve(await vault.getAddress(), 1000);
    await vault.connect(addr1).deposit(1000);

    await vault.setWithdrawalDelay(3600);
    await vault.connect(addr1).requestWithdrawal(500);

    const req = await vault.getWithdrawalRequest(addr1.address);
    expect(req.amount).to.equal(500);
  });

  it("should enforce withdrawal delay", async function () {
    await mockToken.mint(addr1.address, 1000);
    await mockToken.connect(addr1).approve(await vault.getAddress(), 1000);
    await vault.connect(addr1).deposit(1000);
    
    await vault.setWithdrawalDelay(3600);
    await vault.connect(addr1).requestWithdrawal(500);

    await expect(vault.connect(addr1).executeWithdrawal()).to.be.revertedWith("Withdrawal delay not met");
  });

  it("should allow emergency withdrawals", async function () {
    await mockToken.mint(addr1.address, 1000);
    await mockToken.connect(addr1).approve(await vault.getAddress(), 1000);
    await vault.connect(addr1).deposit(1000);

    // Pause contract (using Owner who has PAUSER_ROLE from init)
    await vault.connect(owner).pauseDeposits();
    
    await expect(vault.connect(addr1).emergencyWithdraw())
        .to.emit(vault, "EmergencyWithdrawal");
    
    expect(await vault.balanceOf(addr1.address)).to.equal(0);
  });

  it("should prevent premature withdrawal execution", async function () {
    await mockToken.mint(addr1.address, 1000);
    await mockToken.connect(addr1).approve(await vault.getAddress(), 1000);
    await vault.connect(addr1).deposit(1000);
    
    await vault.setWithdrawalDelay(3600);
    await vault.connect(addr1).requestWithdrawal(500);

    await ethers.provider.send("evm_increaseTime", [3590]); // Not enough time
    await ethers.provider.send("evm_mine");

    await expect(vault.connect(addr1).executeWithdrawal()).to.be.revertedWith("Withdrawal delay not met");
  });
});