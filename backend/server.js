const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB connection
const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://localhost:27017/rental-marketplace";

mongoose
  .connect(MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  })
  .then(() => console.log("MongoDB connected"))
  .catch((err) => console.error("MongoDB connection error:", err));

// Models
const Listing = require("./models/Listing");
const Rental = require("./models/Rental");

// Routes
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", message: "Rental Marketplace API is running" });
});

// Get all active listings
app.get("/api/listings", async (req, res) => {
  try {
    const listings = await Listing.find({ isActive: true }).sort({
      createdAt: -1,
    });
    res.json(listings);
  } catch (error) {
    console.error("Error fetching listings:", error);
    res.status(500).json({ error: "Failed to fetch listings" });
  }
});

// Get listing by ID
app.get("/api/listings/:id", async (req, res) => {
  try {
    const listing = await Listing.findOne({ listingId: req.params.id });
    if (!listing) {
      return res.status(404).json({ error: "Listing not found" });
    }
    res.json(listing);
  } catch (error) {
    console.error("Error fetching listing:", error);
    res.status(500).json({ error: "Failed to fetch listing" });
  }
});

// Get active rentals
app.get("/api/rentals", async (req, res) => {
  try {
    const rentals = await Rental.find({ isReturned: false }).sort({
      startTime: -1,
    });
    res.json(rentals);
  } catch (error) {
    console.error("Error fetching rentals:", error);
    res.status(500).json({ error: "Failed to fetch rentals" });
  }
});

// Get rentals by renter address
app.get("/api/rentals/renter/:address", async (req, res) => {
  try {
    const rentals = await Rental.find({
      renter: req.params.address.toLowerCase(),
      isReturned: false,
    }).sort({ startTime: -1 });
    res.json(rentals);
  } catch (error) {
    console.error("Error fetching renter rentals:", error);
    res.status(500).json({ error: "Failed to fetch rentals" });
  }
});

// Get listings by owner address
app.get("/api/listings/owner/:address", async (req, res) => {
  try {
    const listings = await Listing.find({
      owner: req.params.address.toLowerCase(),
    }).sort({ createdAt: -1 });
    res.json(listings);
  } catch (error) {
    console.error("Error fetching owner listings:", error);
    res.status(500).json({ error: "Failed to fetch listings" });
  }
});

// Sync listing from blockchain (called by indexer)
app.post("/api/listings/sync", async (req, res) => {
  try {
    const {
      listingId,
      nftContract,
      tokenId,
      owner,
      dailyFee,
      minDuration,
      maxDuration,
      isActive,
    } = req.body;

    const listing = await Listing.findOneAndUpdate(
      { listingId },
      {
        listingId,
        nftContract: nftContract.toLowerCase(),
        tokenId,
        owner: owner.toLowerCase(),
        dailyFee,
        minDuration,
        maxDuration,
        isActive,
        updatedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    res.json(listing);
  } catch (error) {
    console.error("Error syncing listing:", error);
    res.status(500).json({ error: "Failed to sync listing" });
  }
});

// Sync rental from blockchain (called by indexer)
app.post("/api/rentals/sync", async (req, res) => {
  try {
    const { listingId, renter, startTime, endTime, totalFee, isReturned } =
      req.body;

    const rental = await Rental.findOneAndUpdate(
      { listingId },
      {
        listingId,
        renter: renter.toLowerCase(),
        startTime: new Date(startTime * 1000),
        endTime: new Date(endTime * 1000),
        totalFee,
        isReturned,
        updatedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    res.json(rental);
  } catch (error) {
    console.error("Error syncing rental:", error);
    res.status(500).json({ error: "Failed to sync rental" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
