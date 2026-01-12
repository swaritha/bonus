const { expect } = require("chai");
const { ethers, upgrades } = require("hardhat");

describe("TokenVaultV1", function () {
  let TokenVaultV1, vault, mockToken, owner, addr1;
  const DEPOSIT_FEE = 500; // 5% fee

  beforeEach(async function () {
    [owner, addr1] = await ethers.getSigners();
    const MockERC20 = await ethers.getContractFactory("MockERC20");
    mockToken = await MockERC20.deploy("Test", "TST");
    
    TokenVaultV1 = await ethers.getContractFactory("TokenVaultV1");
    vault = await upgrades.deployProxy(TokenVaultV1, [
      await mockToken.getAddress(),
      owner.address,
      DEPOSIT_FEE
    ], { initializer: "initialize", kind: "uups" });
  });

  it("should initialize with correct parameters", async function () {
    expect(await vault.token()).to.equal(await mockToken.getAddress());
    expect(await vault.getDepositFee()).to.equal(DEPOSIT_FEE);
  });

  it("should allow deposits and update balances", async function () {
    const amount = ethers.parseEther("1000");
    await mockToken.mint(addr1.address, amount);
    await mockToken.connect(addr1).approve(await vault.getAddress(), amount);

    await vault.connect(addr1).deposit(amount);
    
    // 1000 - 5% = 950
    expect(await vault.balanceOf(addr1.address)).to.equal(ethers.parseEther("950"));
  });

  it("should deduct deposit fee correctly", async function () {
    const amount = ethers.parseEther("1000");
    await mockToken.mint(addr1.address, amount);
    await mockToken.connect(addr1).approve(await vault.getAddress(), amount);

    await vault.connect(addr1).deposit(amount);
    
    // Explicit check for fee deduction logic
    expect(await vault.balanceOf(addr1.address)).to.equal(ethers.parseEther("950"));
  });

  it("should allow withdrawals and update balances", async function () {
    const amount = ethers.parseEther("1000");
    await mockToken.mint(addr1.address, amount);
    await mockToken.connect(addr1).approve(await vault.getAddress(), amount);
    await vault.connect(addr1).deposit(amount); // Bal: 950

    await vault.connect(addr1).withdraw(ethers.parseEther("950"));
    expect(await vault.balanceOf(addr1.address)).to.equal(0);
  });

  it("should prevent withdrawal of more than balance", async function () {
    const amount = ethers.parseEther("1000");
    await mockToken.mint(addr1.address, amount);
    await mockToken.connect(addr1).approve(await vault.getAddress(), amount);
    await vault.connect(addr1).deposit(amount); // Bal: 950

    await expect(
      vault.connect(addr1).withdraw(ethers.parseEther("951"))
    ).to.be.revertedWith("Insufficient balance");
  });

  it("should prevent reinitialization", async function () {
    await expect(
      vault.initialize(await mockToken.getAddress(), owner.address, DEPOSIT_FEE)
    ).to.be.reverted;
  });
});