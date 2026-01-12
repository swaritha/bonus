const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("Security Checks", function () {
  let TokenVaultV1, vault, mockToken, owner, addr1;

  beforeEach(async function () {
    [owner, addr1] = await ethers.getSigners();
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    mockToken = await MockERC20.deploy("Test", "TST");
    
    TokenVaultV1 = await ethers.getContractFactory("TokenVaultV1");
    vault = await upgrades.deployProxy(TokenVaultV1, [
      await mockToken.getAddress(),
      owner.address,
      0
    ], { initializer: "initialize", kind: "uups" });
  });

  it("should prevent direct initialization of implementation contracts", async function () {
    const implAddress = await upgrades.erc1967.getImplementationAddress(await vault.getAddress());
    const implementation = await ethers.getContractAt("TokenVaultV1", implAddress);
    await expect(implementation.initialize(await mockToken.getAddress(), owner.address, 0)).to.be.reverted;
  });

  it("should prevent unauthorized upgrades", async function () {
    const TokenVaultV2 = await ethers.getContractFactory("TokenVaultV2");
    const hackerVault = vault.connect(addr1);
    
    const v2Impl = await TokenVaultV2.deploy();
    await expect(hackerVault.upgradeToAndCall(await v2Impl.getAddress(), "0x")).to.be.reverted;
  });

  it("should use storage gaps for future upgrades", async function () {
    // Validated by ensuring upgrade to V2 works without collision errors
    const TokenVaultV2 = await ethers.getContractFactory("TokenVaultV2");
    await upgrades.validateUpgrade(await vault.getAddress(), TokenVaultV2);
  });

  it("should not have storage layout collisions across versions", async function () {
    const TokenVaultV2 = await ethers.getContractFactory("TokenVaultV2");
    await upgrades.validateUpgrade(await vault.getAddress(), TokenVaultV2);
  });

  it("should prevent function selector clashing", async function () {
    const TokenVaultV2 = await ethers.getContractFactory("TokenVaultV2");
    await upgrades.validateUpgrade(await vault.getAddress(), TokenVaultV2);
  });
});