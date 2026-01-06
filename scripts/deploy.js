const hre = require("hardhat");

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  console.log("Deploying contracts with the account:", deployer.address);
  console.log("Account balance:", (await hre.ethers.provider.getBalance(deployer.address)).toString());

  // Deploy RentalMarket
  const RentalMarket = await hre.ethers.getContractFactory("RentalMarket");
  const rentalMarket = await RentalMarket.deploy(deployer.address);
  await rentalMarket.waitForDeployment();

  const rentalMarketAddress = await rentalMarket.getAddress();
  console.log("RentalMarket deployed to:", rentalMarketAddress);

  // Deploy GameAsset (for testing/demo purposes)
  const GameAsset = await hre.ethers.getContractFactory("GameAsset");
  const gameAsset = await GameAsset.deploy(deployer.address);
  await gameAsset.waitForDeployment();

  const gameAssetAddress = await gameAsset.getAddress();
  console.log("GameAsset deployed to:", gameAssetAddress);

  // Save deployment addresses
  const fs = require("fs");
  const deploymentsDir = "./deployments";
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir);
  }

  const deploymentInfo = {
    network: hre.network.name,
    chainId: (await hre.ethers.provider.getNetwork()).chainId,
    rentalMarket: rentalMarketAddress,
    gameAsset: gameAssetAddress,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
  };

  fs.writeFileSync(
    `${deploymentsDir}/${hre.network.name}.json`,
    JSON.stringify(deploymentInfo, null, 2)
  );

  console.log("\nDeployment info saved to:", `${deploymentsDir}/${hre.network.name}.json`);

  // Verify contracts on Etherscan (if on a supported network)
  if (hre.network.name !== "hardhat" && hre.network.name !== "localhost") {
    console.log("\nWaiting for block confirmations...");
    await rentalMarket.deploymentTransaction().wait(5);

    console.log("Verifying RentalMarket...");
    try {
      await hre.run("verify:verify", {
        address: rentalMarketAddress,
        constructorArguments: [deployer.address],
      });
    } catch (error) {
      console.log("Verification failed:", error.message);
    }

    console.log("Verifying GameAsset...");
    try {
      await hre.run("verify:verify", {
        address: gameAssetAddress,
        constructorArguments: [deployer.address],
      });
    } catch (error) {
      console.log("Verification failed:", error.message);
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });



