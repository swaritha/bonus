const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("Upgrade V1 to V2", function () {
  let vault, mockToken, owner, addr1;

  beforeEach(async function () {
    [owner, addr1] = await ethers.getSigners();
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    mockToken = await MockERC20.deploy("Test", "TST");

    const TokenVaultV1 = await ethers.getContractFactory("TokenVaultV1");
    // Deploy V1 with 0 fee for easier math
    vault = await upgrades.deployProxy(TokenVaultV1, [
      await mockToken.getAddress(),
      owner.address,
      0 
    ], { initializer: "initialize", kind: "uups" });

    // Deposit in V1
    await mockToken.mint(addr1.address, ethers.parseEther("1000"));
    await mockToken.connect(addr1).approve(await vault.getAddress(), ethers.parseEther("1000"));
    await vault.connect(addr1).deposit(ethers.parseEther("1000"));

    // Upgrade to V2
    const TokenVaultV2 = await ethers.getContractFactory("TokenVaultV2");
    vault = await upgrades.upgradeProxy(await vault.getAddress(), TokenVaultV2, {
        call: { fn: "initializeV2" }
    });
  });

  it("should preserve user balances after upgrade", async function () {
    expect(await vault.balanceOf(addr1.address)).to.equal(ethers.parseEther("1000"));
  });

  it("should preserve total deposits after upgrade", async function () {
    expect(await vault.totalDeposits()).to.equal(ethers.parseEther("1000"));
  });

  it("should maintain admin access control after upgrade", async function () {
    const UPGRADER_ROLE = await vault.UPGRADER_ROLE();
    expect(await vault.hasRole(UPGRADER_ROLE, owner.address)).to.be.true;
  });

  it("should allow setting yield rate in V2", async function () {
    await vault.setYieldRate(500); // 5%
    expect(await vault.getYieldRate()).to.equal(500);
  });

  it("should calculate yield correctly", async function () {
    await vault.setYieldRate(500); // 5% APY
    
    // Simulate 365 days
    // 365 days in seconds = 31536000
    await ethers.provider.send("evm_increaseTime", [31536000]);
    await ethers.provider.send("evm_mine");

    // Expected: 1000 * 5% = 50 tokens
    const pending = await vault.getUserYield(addr1.address);
    // Allow small margin for integer division
    expect(pending).to.be.closeTo(ethers.parseEther("50"), ethers.parseEther("0.1"));
  });

  it("should prevent non-admin from setting yield rate", async function () {
    await expect(
        vault.connect(addr1).setYieldRate(100)
    ).to.be.reverted;
  });

  it("should allow pausing deposits in V2", async function () {
    await vault.pauseDeposits();
    expect(await vault.isDepositsPaused()).to.be.true;
    
    await expect(vault.connect(addr1).deposit(100)).to.be.reverted;
  });
});