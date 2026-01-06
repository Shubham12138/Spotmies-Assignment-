const hre = require("hardhat");
const fs = require("fs");

/**
 * Helper script to set up local development environment
 * Mints test tokens and creates sample listings
 */
async function main() {
  const [deployer, owner, renter] = await hre.ethers.getSigners();

  console.log("Setting up local development environment...");
  console.log("Deployer:", deployer.address);
  console.log("Owner:", owner.address);
  console.log("Renter:", renter.address);

  // Load deployment addresses
  const deploymentFile = "./deployments/localhost.json";
  if (!fs.existsSync(deploymentFile)) {
    console.error("Contracts not deployed. Please run: npm run deploy:local");
    process.exit(1);
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentFile, "utf8"));
  const rentalMarketAddress = deployment.rentalMarket;
  const gameAssetAddress = deployment.gameAsset;

  console.log("\nUsing contracts:");
  console.log("RentalMarket:", rentalMarketAddress);
  console.log("GameAsset:", gameAssetAddress);

  // Get contracts
  const GameAsset = await hre.ethers.getContractFactory("GameAsset");
  const RentalMarket = await hre.ethers.getContractFactory("RentalMarket");

  const gameAsset = GameAsset.attach(gameAssetAddress);
  const rentalMarket = RentalMarket.attach(rentalMarketAddress);

  // Mint tokens to owner
  console.log("\nMinting test tokens...");
  for (let i = 0; i < 3; i++) {
    const tx = await gameAsset.connect(owner).mint(owner.address);
    await tx.wait();
    console.log(`Minted token ${i} to ${owner.address}`);
  }

  // Approve rental market
  console.log("\nApproving rental market...");
  for (let i = 0; i < 3; i++) {
    const tx = await gameAsset.connect(owner).approve(rentalMarketAddress, i);
    await tx.wait();
  }

  // Create sample listings
  console.log("\nCreating sample listings...");
  const listings = [
    {
      tokenId: 0,
      dailyFee: hre.ethers.parseEther("0.1"),
      minDuration: 1,
      maxDuration: 7,
    },
    {
      tokenId: 1,
      dailyFee: hre.ethers.parseEther("0.2"),
      minDuration: 3,
      maxDuration: 14,
    },
    {
      tokenId: 2,
      dailyFee: hre.ethers.parseEther("0.05"),
      minDuration: 1,
      maxDuration: 30,
    },
  ];

  for (const listing of listings) {
    const tx = await rentalMarket
      .connect(owner)
      .listAsset(
        gameAssetAddress,
        listing.tokenId,
        listing.dailyFee,
        listing.minDuration,
        listing.maxDuration
      );
    const receipt = await tx.wait();
    console.log(`Created listing for token ${listing.tokenId}`);
  }

  console.log("\n✅ Local development environment set up successfully!");
  console.log("\nNext steps:");
  console.log("1. Start backend: cd backend && npm run dev");
  console.log("2. Start frontend: cd frontend && npm start");
  console.log("3. Connect MetaMask to localhost:8545");
  console.log("4. Import test accounts from Hardhat node output");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });



