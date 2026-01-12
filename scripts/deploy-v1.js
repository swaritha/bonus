const { ethers, upgrades } = require("hardhat");

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with the account:", deployer.address);

  // 1. Deploy Mock Token (Required for Vault initialization)
  const MockERC20 = await ethers.getContractFactory("MockERC20");
  const mockToken = await MockERC20.deploy("Test Token", "TST");
  await mockToken.waitForDeployment();
  const tokenAddress = await mockToken.getAddress();
  console.log("MockToken deployed to:", tokenAddress);

  // 2. Deploy TokenVaultV1 (UUPS Proxy)
  // Arguments: [tokenAddress, adminAddress, depositFee]
  // Fee = 500 Basis Points (5%)
  const TokenVaultV1 = await ethers.getContractFactory("TokenVaultV1");
  console.log("Deploying TokenVaultV1 Proxy...");
  
  const vault = await upgrades.deployProxy(TokenVaultV1, [
    tokenAddress, 
    deployer.address, 
    500 
  ], { 
    initializer: "initialize", 
    kind: "uups" 
  });

  await vault.waitForDeployment();
  console.log("TokenVaultV1 (Proxy) deployed to:", await vault.getAddress());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });