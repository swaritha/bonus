const { ethers, upgrades } = require("hardhat");

async function main() {
  const proxyAddress = "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0"; // <--- PASTE PROXY ADDRESS HERE

  if (proxyAddress === "YOUR_PROXY_ADDRESS_HERE") {
    console.error("Error: Please set the proxyAddress in scripts/upgrade-to-v3.js");
    process.exit(1);
  }

  console.log("Upgrading V2 to V3...");

  const TokenVaultV3 = await ethers.getContractFactory("TokenVaultV3");
  
  // No 'call' needed as we are not re-initializing storage, just appending logic
  const vaultV3 = await upgrades.upgradeProxy(proxyAddress, TokenVaultV3);
  await vaultV3.waitForDeployment();

  console.log("Vault upgraded to V3 at:", await vaultV3.getAddress());
  console.log("New Version:", await vaultV3.getImplementationVersion());

  // Post-upgrade configuration
  console.log("Setting withdrawal delay to 3 days...");
  // 3 days = 3 * 24 * 60 * 60 = 259200 seconds
  const tx = await vaultV3.setWithdrawalDelay(259200);
  await tx.wait();
  
  console.log("Withdrawal delay set successfully.");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });