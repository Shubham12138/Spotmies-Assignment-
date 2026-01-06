const mongoose = require("mongoose");

const rentalSchema = new mongoose.Schema(
  {
    listingId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    renter: {
      type: String,
      required: true,
      lowercase: true,
      index: true,
    },
    startTime: {
      type: Date,
      required: true,
    },
    endTime: {
      type: Date,
      required: true,
    },
    totalFee: {
      type: String,
      required: true,
    },
    isReturned: {
      type: Boolean,
      default: false,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("Rental", rentalSchema);
