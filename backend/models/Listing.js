const mongoose = require("mongoose");

const listingSchema = new mongoose.Schema(
  {
    listingId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    nftContract: {
      type: String,
      required: true,
      lowercase: true,
    },
    tokenId: {
      type: String,
      required: true,
    },
    owner: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    dailyFee: {
      type: String,
      required: true,
    },
    minDuration: {
      type: Number,
      required: true,
    },
    maxDuration: {
      type: Number,
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Listing", listingSchema);
