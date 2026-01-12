# UUPS Upgradeable TokenVault

This repository contains a production-grade upgradeable smart contract system implementing the UUPS pattern.

## Architecture
- **V1:** Basic Deposits & Withdrawals with Fee Logic.
- **V2:** Yield Generation (Time-based) & Pausable security.
- **V3:** Two-step Withdrawal Pattern (Request -> Wait -> Execute) & Emergency Exit.

## Tech Stack
- Hardhat
- OpenZeppelin Upgradeable Contracts (UUPS)
- Solidity 0.8.24

## How to Run
1. Install dependencies:
   ```bash
   npm install
   ```

2. Run the Test Suite (Includes V1, V2, V3, and Security checks):
```bash
npx hardhat compile
npx hardhat test
```


3. Deploy to Local Network:
```bash
npx hardhat node
npx hardhat run scripts/deploy-v1.js --network localhost
# Update proxy address in upgrade scripts
npx hardhat run scripts/upgrade-to-v2.js --network localhost
npx hardhat run scripts/upgrade-to-v3.js --network localhost

```
