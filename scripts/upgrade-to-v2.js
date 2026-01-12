const { ethers, upgrades } = require("hardhat");

async function main() {
  const proxyAddress = "0x9fE46736679d2D9a65F0992F2272dE9f3c7fa6e0"; // <--- PASTE V1 PROXY ADDRESS HERE

  if (proxyAddress === "YOUR_PROXY_ADDRESS_HERE") {
    console.error("Error: Please set the proxyAddress in scripts/upgrade-to-v2.js");
    process.exit(1);
  }

  console.log("Upgrading V1 to V2...");

  const TokenVaultV2 = await ethers.getContractFactory("TokenVaultV2");
  
  // Upgrade Proxy and call initializeV2 atomically
  const vaultV2 = await upgrades.upgradeProxy(proxyAddress, TokenVaultV2, {
    call: { fn: "initializeV2" }
  });

  await vaultV2.waitForDeployment();
  console.log("Vault upgraded to V2 at:", await vaultV2.getAddress());

  // Verification
  console.log("New Version:", await vaultV2.getImplementationVersion());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });