const { ethers } = require("ethers");
const axios = require("axios");
require("dotenv").config();

const RENTAL_MARKET_ABI = [
  "function listingCounter() external view returns (uint256)",
  "function getListing(uint256 listingId) external view returns (address nftContract, uint256 tokenId, address owner, uint256 dailyFee, uint256 minDuration, uint256 maxDuration, bool isActive)",
  "function getActiveRental(uint256 listingId) external view returns (address renter, uint256 startTime, uint256 endTime, uint256 totalFee, bool isReturned)",
  "event AssetListed(uint256 indexed listingId, address indexed nftContract, uint256 indexed tokenId, address owner, uint256 dailyFee, uint256 minDuration, uint256 maxDuration)",
  "event AssetRented(uint256 indexed listingId, address indexed renter, uint256 startTime, uint256 endTime, uint256 totalFee)",
  "event AssetReturned(uint256 indexed listingId, address indexed renter, uint256 returnTime, bool premature)",
  "event FeeClaimed(address indexed owner, uint256 amount)",
  "event ListingCancelled(uint256 indexed listingId)",
];

const API_URL = process.env.API_URL || "http://localhost:5000/api";

class RentalMarketIndexer {
  constructor(provider, contractAddress) {
    this.provider = provider;
    this.contract = new ethers.Contract(
      contractAddress,
      RENTAL_MARKET_ABI,
      provider
    );
    this.isIndexing = false;
  }

  async startIndexing() {
    console.log("Starting indexer...");
    this.isIndexing = true;

    // Initial sync
    await this.syncAllListings();
    await this.syncAllRentals();

    // Listen for new events
    this.contract.on(
      "AssetListed",
      async (
        listingId,
        nftContract,
        tokenId,
        owner,
        dailyFee,
        minDuration,
        maxDuration,
        event
      ) => {
        console.log("New listing detected:", listingId.toString());
        await this.syncListing(listingId);
      }
    );

    this.contract.on(
      "AssetRented",
      async (listingId, renter, startTime, endTime, totalFee, event) => {
        console.log("New rental detected:", listingId.toString());
        await this.syncRental(listingId);
      }
    );

    this.contract.on(
      "AssetReturned",
      async (listingId, renter, returnTime, premature, event) => {
        console.log("Asset returned:", listingId.toString());
        await this.syncRental(listingId);
      }
    );

    this.contract.on("ListingCancelled", async (listingId, event) => {
      console.log("Listing cancelled:", listingId.toString());
      await this.syncListing(listingId);
    });

    // Periodic sync every 30 seconds
    setInterval(async () => {
      if (this.isIndexing) {
        await this.syncAllListings();
        await this.syncAllRentals();
      }
    }, 30000);

    console.log("Indexer started and listening for events");
  }

  async syncAllListings() {
    try {
      const listingCount = await this.contract.listingCounter();
      console.log(`Syncing ${listingCount.toString()} listings...`);

      for (let i = 0; i < listingCount; i++) {
        await this.syncListing(i);
      }
    } catch (error) {
      console.error("Error syncing all listings:", error);
    }
  }

  async syncListing(listingId) {
    try {
      const listing = await this.contract.getListing(listingId);

      await axios.post(`${API_URL}/listings/sync`, {
        listingId: listingId.toString(),
        nftContract: listing.nftContract,
        tokenId: listing.tokenId.toString(),
        owner: listing.owner,
        dailyFee: listing.dailyFee.toString(),
        minDuration: listing.minDuration.toString(),
        maxDuration: listing.maxDuration.toString(),
        isActive: listing.isActive,
      });
    } catch (error) {
      console.error(`Error syncing listing ${listingId}:`, error.message);
    }
  }

  async syncAllRentals() {
    try {
      const listingCount = await this.contract.listingCounter();
      console.log(`Syncing rentals for ${listingCount.toString()} listings...`);

      for (let i = 0; i < listingCount; i++) {
        await this.syncRental(i);
      }
    } catch (error) {
      console.error("Error syncing all rentals:", error);
    }
  }

  async syncRental(listingId) {
    try {
      const rental = await this.contract.getActiveRental(listingId);

      // Only sync if there's an active rental
      if (rental.renter !== ethers.ZeroAddress) {
        await axios.post(`${API_URL}/rentals/sync`, {
          listingId: listingId.toString(),
          renter: rental.renter,
          startTime: rental.startTime.toString(),
          endTime: rental.endTime.toString(),
          totalFee: rental.totalFee.toString(),
          isReturned: rental.isReturned,
        });
      }
    } catch (error) {
      // Rental might not exist, which is fine
      if (!error.message.includes("revert")) {
        console.error(`Error syncing rental ${listingId}:`, error.message);
      }
    }
  }

  stop() {
    this.isIndexing = false;
    this.contract.removeAllListeners();
    console.log("Indexer stopped");
  }
}

// Start indexer if run directly
if (require.main === module) {
  const RPC_URL = process.env.RPC_URL || "http://127.0.0.1:8545";
  const CONTRACT_ADDRESS = process.env.RENTAL_MARKET_ADDRESS;

  if (!CONTRACT_ADDRESS) {
    console.error("RENTAL_MARKET_ADDRESS not set in environment variables");
    process.exit(1);
  }

  const provider = new ethers.JsonRpcProvider(RPC_URL);
  const indexer = new RentalMarketIndexer(provider, CONTRACT_ADDRESS);

  indexer.startIndexing().catch(console.error);

  // Graceful shutdown
  process.on("SIGINT", () => {
    indexer.stop();
    process.exit(0);
  });
}

module.exports = RentalMarketIndexer;
