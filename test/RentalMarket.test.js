const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time } = require("@nomicfoundation/hardhat-network-helpers");

describe("RentalMarket", function () {
  let rentalMarket;
  let gameAsset;
  let owner, renter1, renter2, other;
  let listingId;

  beforeEach(async function () {
    [owner, renter1, renter2, other] = await ethers.getSigners();

    // Deploy GameAsset contract
    const GameAsset = await ethers.getContractFactory("GameAsset");
    gameAsset = await GameAsset.deploy(owner.address);
    await gameAsset.waitForDeployment();

    // Deploy RentalMarket contract
    const RentalMarket = await ethers.getContractFactory("RentalMarket");
    rentalMarket = await RentalMarket.deploy(owner.address);
    await rentalMarket.waitForDeployment();

    // Mint a token to owner
    await gameAsset.mint(owner.address);
    const tokenId = 0;

    // Approve rental market to transfer token
    await gameAsset.approve(await rentalMarket.getAddress(), tokenId);

    // List asset for rent
    const dailyFee = ethers.parseEther("0.1"); // 0.1 ETH per day
    const minDuration = 1; // 1 day
    const maxDuration = 30; // 30 days

    const tx = await rentalMarket.listAsset(
      await gameAsset.getAddress(),
      tokenId,
      dailyFee,
      minDuration,
      maxDuration
    );
    const receipt = await tx.wait();
    const event = receipt.logs.find(
      (log) => {
        try {
          const parsed = rentalMarket.interface.parseLog(log);
          return parsed && parsed.name === "AssetListed";
        } catch {
          return false;
        }
      }
    );
    if (event) {
      const parsed = rentalMarket.interface.parseLog(event);
      listingId = Number(parsed.args.listingId);
    } else {
      // Fallback: get from contract
      listingId = 0;
    }
  });

  describe("Listing Assets", function () {
    it("Should list an asset successfully", async function () {
      const listing = await rentalMarket.getListing(listingId);
      expect(listing.nftContract).to.equal(await gameAsset.getAddress());
      expect(listing.tokenId).to.equal(0);
      expect(listing.owner).to.equal(owner.address);
      expect(listing.dailyFee).to.equal(ethers.parseEther("0.1"));
      expect(listing.isActive).to.be.true;
    });

    it("Should fail to list if not the owner", async function () {
      await gameAsset.mint(renter1.address);
      await gameAsset.connect(renter1).approve(await rentalMarket.getAddress(), 1);

      await expect(
        rentalMarket.connect(renter1).listAsset(
          await gameAsset.getAddress(),
          0, // Token owned by owner
          ethers.parseEther("0.1"),
          1,
          30
        )
      ).to.be.revertedWith("Not the owner of this token");
    });

    it("Should cancel a listing", async function () {
      await rentalMarket.cancelListing(listingId);
      const listing = await rentalMarket.getListing(listingId);
      expect(listing.isActive).to.be.false;
    });
  });

  describe("Renting Assets", function () {
    it("Should rent an asset successfully", async function () {
      const duration = 5; // 5 days
      const totalFee = ethers.parseEther("0.5"); // 0.1 ETH * 5 days

      await expect(
        rentalMarket.connect(renter1).rentAsset(listingId, duration, {
          value: totalFee,
        })
      )
        .to.emit(rentalMarket, "AssetRented")
        .withArgs(listingId, renter1.address, anyValue, anyValue, totalFee);

      const rental = await rentalMarket.getActiveRental(listingId);
      expect(rental.renter).to.equal(renter1.address);
      expect(rental.totalFee).to.equal(totalFee);
      expect(rental.isReturned).to.be.false;

      // Check NFT is transferred to rental market
      expect(await gameAsset.ownerOf(0)).to.equal(await rentalMarket.getAddress());
    });

    it("Should fail to rent with insufficient payment", async function () {
      const duration = 5;
      const insufficientFee = ethers.parseEther("0.3");

      await expect(
        rentalMarket.connect(renter1).rentAsset(listingId, duration, {
          value: insufficientFee,
        })
      ).to.be.revertedWith("Insufficient payment");
    });

    it("Should fail to rent with duration out of range", async function () {
      const tooShort = 0;
      const tooLong = 31;

      await expect(
        rentalMarket.connect(renter1).rentAsset(listingId, tooShort, {
          value: ethers.parseEther("0.1"),
        })
      ).to.be.revertedWith("Duration out of range");

      await expect(
        rentalMarket.connect(renter1).rentAsset(listingId, tooLong, {
          value: ethers.parseEther("3.1"),
        })
      ).to.be.revertedWith("Duration out of range");
    });

    it("Should refund excess payment", async function () {
      const duration = 5;
      const totalFee = ethers.parseEther("0.5");
      const excessPayment = ethers.parseEther("1.0");

      const initialBalance = await ethers.provider.getBalance(renter1.address);
      const tx = await rentalMarket.connect(renter1).rentAsset(listingId, duration, {
        value: excessPayment,
      });
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      const finalBalance = await ethers.provider.getBalance(renter1.address);

      // Should refund the excess (0.5 ETH)
      expect(initialBalance - finalBalance - gasUsed).to.be.closeTo(
        totalFee,
        ethers.parseEther("0.01")
      );
    });
  });

  describe("Returning Assets", function () {
    beforeEach(async function () {
      // Rent asset first
      const duration = 5;
      const totalFee = ethers.parseEther("0.5");
      await rentalMarket.connect(renter1).rentAsset(listingId, duration, {
        value: totalFee,
      });
    });

    it("Should return asset after expiry", async function () {
      const rental = await rentalMarket.getActiveRental(listingId);
      const endTime = Number(rental.endTime);

      // Fast forward time past expiry
      await time.increaseTo(endTime + 1);

      // Anyone can return expired rentals
      await expect(rentalMarket.connect(other).returnAsset(listingId))
        .to.emit(rentalMarket, "AssetReturned")
        .withArgs(listingId, renter1.address, anyValue, false);

      const returnedRental = await rentalMarket.getActiveRental(listingId);
      expect(returnedRental.isReturned).to.be.true;

      // NFT should be returned to owner
      expect(await gameAsset.ownerOf(0)).to.equal(owner.address);
    });

    it("Should allow premature return by renter", async function () {
      const rental = await rentalMarket.getActiveRental(listingId);
      const startTime = Number(rental.startTime);

      // Fast forward 2 days (rented for 5 days)
      await time.increaseTo(startTime + 2 * 24 * 60 * 60);

      const initialRenterBalance = await ethers.provider.getBalance(renter1.address);
      const tx = await rentalMarket.connect(renter1).returnAsset(listingId);
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      const finalRenterBalance = await ethers.provider.getBalance(renter1.address);

      // Should refund for unused days (3 days = 0.3 ETH)
      const expectedRefund = ethers.parseEther("0.3");
      expect(finalRenterBalance - initialRenterBalance + gasUsed).to.be.closeTo(
        expectedRefund,
        ethers.parseEther("0.01")
      );

      const returnedRental = await rentalMarket.getActiveRental(listingId);
      expect(returnedRental.isReturned).to.be.true;
    });

    it("Should not allow premature return by non-renter", async function () {
      await expect(
        rentalMarket.connect(other).returnAsset(listingId)
      ).to.be.revertedWith("Not authorized to return");
    });

    it("Should not refund if returned on last day", async function () {
      const rental = await rentalMarket.getActiveRental(listingId);
      const endTime = Number(rental.endTime);

      // Return just before expiry (within last day)
      await time.increaseTo(endTime - 1);

      const initialRenterBalance = await ethers.provider.getBalance(renter1.address);
      await rentalMarket.connect(renter1).returnAsset(listingId);
      const finalRenterBalance = await ethers.provider.getBalance(renter1.address);

      // No refund should be given (rounded up to full day)
      expect(finalRenterBalance).to.equal(initialRenterBalance);
    });
  });

  describe("Fee Distribution", function () {
    it("Should accumulate fees for owner", async function () {
      const duration = 5;
      const totalFee = ethers.parseEther("0.5");

      await rentalMarket.connect(renter1).rentAsset(listingId, duration, {
        value: totalFee,
      });

      const accumulatedFee = await rentalMarket.accumulatedFees(owner.address);
      expect(accumulatedFee).to.equal(totalFee);
    });

    it("Should allow owner to claim fees", async function () {
      const duration = 5;
      const totalFee = ethers.parseEther("0.5");

      await rentalMarket.connect(renter1).rentAsset(listingId, duration, {
        value: totalFee,
      });

      // Return asset first
      const rental = await rentalMarket.getActiveRental(listingId);
      await time.increaseTo(Number(rental.endTime) + 1);
      await rentalMarket.connect(other).returnAsset(listingId);

      const initialBalance = await ethers.provider.getBalance(owner.address);
      const tx = await rentalMarket.claimFee();
      const receipt = await tx.wait();
      const gasUsed = receipt.gasUsed * receipt.gasPrice;
      const finalBalance = await ethers.provider.getBalance(owner.address);

      expect(finalBalance - initialBalance + gasUsed).to.be.closeTo(
        totalFee,
        ethers.parseEther("0.01")
      );

      const accumulatedFee = await rentalMarket.accumulatedFees(owner.address);
      expect(accumulatedFee).to.equal(0);
    });

    it("Should reduce fees on premature return", async function () {
      const duration = 5;
      const totalFee = ethers.parseEther("0.5");

      await rentalMarket.connect(renter1).rentAsset(listingId, duration, {
        value: totalFee,
      });

      const rental = await rentalMarket.getActiveRental(listingId);
      const startTime = Number(rental.startTime);

      // Return after 2 days
      await time.increaseTo(startTime + 2 * 24 * 60 * 60);
      await rentalMarket.connect(renter1).returnAsset(listingId);

      // Should only accumulate fee for 2 days (0.2 ETH)
      const accumulatedFee = await rentalMarket.accumulatedFees(owner.address);
      expect(accumulatedFee).to.equal(ethers.parseEther("0.2"));
    });

    it("Should handle multiple rentals and fee accumulation", async function () {
      // Create second listing
      await gameAsset.mint(owner.address);
      await gameAsset.approve(await rentalMarket.getAddress(), 1);
      const tx = await rentalMarket.listAsset(
        await gameAsset.getAddress(),
        1,
        ethers.parseEther("0.2"),
        1,
        30
      );
      const receipt = await tx.wait();
      const event = receipt.logs.find(
        (log) => {
          try {
            const parsed = rentalMarket.interface.parseLog(log);
            return parsed && parsed.name === "AssetListed";
          } catch {
            return false;
          }
        }
      );
      let listingId2 = 1; // Default fallback
      if (event) {
        const parsed = rentalMarket.interface.parseLog(event);
        listingId2 = Number(parsed.args.listingId);
      }

      // Rent both assets
      await rentalMarket.connect(renter1).rentAsset(listingId, 3, {
        value: ethers.parseEther("0.3"),
      });
      await rentalMarket.connect(renter2).rentAsset(listingId2, 2, {
        value: ethers.parseEther("0.4"),
      });

      const totalAccumulated = await rentalMarket.accumulatedFees(owner.address);
      expect(totalAccumulated).to.equal(ethers.parseEther("0.7"));
    });
  });

  describe("Edge Cases", function () {
    it("Should prevent renting already rented asset", async function () {
      await rentalMarket.connect(renter1).rentAsset(listingId, 5, {
        value: ethers.parseEther("0.5"),
      });

      await expect(
        rentalMarket.connect(renter2).rentAsset(listingId, 3, {
          value: ethers.parseEther("0.3"),
        })
      ).to.be.revertedWith("Asset is already rented");
    });

    it("Should prevent returning already returned asset", async function () {
      await rentalMarket.connect(renter1).rentAsset(listingId, 5, {
        value: ethers.parseEther("0.5"),
      });

      const rental = await rentalMarket.getActiveRental(listingId);
      await time.increaseTo(Number(rental.endTime) + 1);
      await rentalMarket.connect(other).returnAsset(listingId);

      await expect(
        rentalMarket.connect(other).returnAsset(listingId)
      ).to.be.revertedWith("Asset already returned");
    });

    it("Should check rental expiry correctly", async function () {
      expect(await rentalMarket.isRentalExpired(listingId)).to.be.false;

      await rentalMarket.connect(renter1).rentAsset(listingId, 5, {
        value: ethers.parseEther("0.5"),
      });

      expect(await rentalMarket.isRentalExpired(listingId)).to.be.false;

      const rental = await rentalMarket.getActiveRental(listingId);
      await time.increaseTo(Number(rental.endTime) + 1);

      expect(await rentalMarket.isRentalExpired(listingId)).to.be.true;
    });
  });
});

// Helper for anyValue matcher
const anyValue = () => true;

