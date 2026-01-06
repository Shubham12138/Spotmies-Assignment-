// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/utils/ERC721Holder.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title RentalMarket
 * @dev Smart contract for renting ERC721 game assets
 */
contract RentalMarket is ERC721Holder, Ownable, ReentrancyGuard {
    struct RentalListing {
        address nftContract;
        uint256 tokenId;
        address owner;
        uint256 dailyFee; // Fee per day in wei
        uint256 minDuration; // Minimum rental duration in days
        uint256 maxDuration; // Maximum rental duration in days
        bool isActive;
    }

    struct ActiveRental {
        address renter;
        uint256 startTime;
        uint256 endTime;
        uint256 totalFee;
        bool isReturned;
    }

    // Mapping from listing ID to rental listing
    mapping(uint256 => RentalListing) public listings;
    uint256 public listingCounter;

    // Mapping from listing ID to active rental
    mapping(uint256 => ActiveRental) public activeRentals;

    // Mapping from owner address to accumulated fees
    mapping(address => uint256) public accumulatedFees;

    // Events
    event AssetListed(
        uint256 indexed listingId,
        address indexed nftContract,
        uint256 indexed tokenId,
        address owner,
        uint256 dailyFee,
        uint256 minDuration,
        uint256 maxDuration
    );

    event AssetRented(
        uint256 indexed listingId,
        address indexed renter,
        uint256 startTime,
        uint256 endTime,
        uint256 totalFee
    );

    event AssetReturned(
        uint256 indexed listingId,
        address indexed renter,
        uint256 returnTime,
        bool premature
    );

    event FeeClaimed(address indexed owner, uint256 amount);
    event ListingCancelled(uint256 indexed listingId);

    constructor(address initialOwner) Ownable(initialOwner) {}

    /**
     * @dev List an ERC721 asset for rent
     * @param nftContract Address of the ERC721 contract
     * @param tokenId Token ID to list
     * @param dailyFee Fee per day in wei
     * @param minDuration Minimum rental duration in days
     * @param maxDuration Maximum rental duration in days
     */
    function listAsset(
        address nftContract,
        uint256 tokenId,
        uint256 dailyFee,
        uint256 minDuration,
        uint256 maxDuration
    ) external {
        require(nftContract != address(0), "Invalid NFT contract");
        require(dailyFee > 0, "Daily fee must be greater than 0");
        require(minDuration > 0, "Minimum duration must be greater than 0");
        require(maxDuration >= minDuration, "Max duration must be >= min duration");

        IERC721 nft = IERC721(nftContract);
        require(nft.ownerOf(tokenId) == msg.sender, "Not the owner of this token");
        require(
            nft.getApproved(tokenId) == address(this) ||
                nft.isApprovedForAll(msg.sender, address(this)),
            "Contract not approved to transfer token"
        );

        uint256 listingId = listingCounter++;
        listings[listingId] = RentalListing({
            nftContract: nftContract,
            tokenId: tokenId,
            owner: msg.sender,
            dailyFee: dailyFee,
            minDuration: minDuration,
            maxDuration: maxDuration,
            isActive: true
        });

        emit AssetListed(
            listingId,
            nftContract,
            tokenId,
            msg.sender,
            dailyFee,
            minDuration,
            maxDuration
        );
    }

    /**
     * @dev Rent an asset for a specified duration
     * @param listingId ID of the listing to rent
     * @param duration Rental duration in days
     */
    function rentAsset(uint256 listingId, uint256 duration) external payable nonReentrant {
        RentalListing storage listing = listings[listingId];
        require(listing.isActive, "Listing is not active");
        require(activeRentals[listingId].renter == address(0), "Asset is already rented");
        require(
            duration >= listing.minDuration && duration <= listing.maxDuration,
            "Duration out of range"
        );

        uint256 totalFee = listing.dailyFee * duration;
        require(msg.value >= totalFee, "Insufficient payment");

        // Transfer NFT to this contract
        IERC721 nft = IERC721(listing.nftContract);
        nft.safeTransferFrom(listing.owner, address(this), listing.tokenId);

        // Create active rental
        uint256 startTime = block.timestamp;
        uint256 endTime = startTime + (duration * 1 days);

        activeRentals[listingId] = ActiveRental({
            renter: msg.sender,
            startTime: startTime,
            endTime: endTime,
            totalFee: totalFee,
            isReturned: false
        });

        // Store fee for owner to claim later
        accumulatedFees[listing.owner] += totalFee;

        // Refund excess payment
        if (msg.value > totalFee) {
            payable(msg.sender).transfer(msg.value - totalFee);
        }

        emit AssetRented(listingId, msg.sender, startTime, endTime, totalFee);
    }

    /**
     * @dev Return a rented asset (can be called by renter or after expiry by anyone)
     * @param listingId ID of the listing
     */
    function returnAsset(uint256 listingId) external nonReentrant {
        ActiveRental storage rental = activeRentals[listingId];
        require(rental.renter != address(0), "No active rental");
        require(!rental.isReturned, "Asset already returned");

        RentalListing storage listing = listings[listingId];
        bool isExpired = block.timestamp >= rental.endTime;
        bool isRenter = msg.sender == rental.renter;

        require(isExpired || isRenter, "Not authorized to return");

        rental.isReturned = true;

        // Return NFT to owner
        IERC721 nft = IERC721(listing.nftContract);
        nft.safeTransferFrom(address(this), listing.owner, listing.tokenId);

        // If returned prematurely, calculate refund
        if (!isExpired && isRenter) {
            uint256 elapsedTime = block.timestamp - rental.startTime;
            uint256 elapsedDays = elapsedTime / 1 days;
            if (elapsedTime % 1 days > 0) {
                elapsedDays++; // Round up to full day
            }

            uint256 usedFee = listing.dailyFee * elapsedDays;
            uint256 refund = rental.totalFee - usedFee;

            if (refund > 0) {
                // Reduce owner's accumulated fee
                accumulatedFees[listing.owner] -= refund;
                // Refund to renter
                payable(rental.renter).transfer(refund);
            }
        }

        emit AssetReturned(listingId, rental.renter, block.timestamp, !isExpired);
    }

    /**
     * @dev Claim accumulated fees
     */
    function claimFee() external nonReentrant {
        uint256 amount = accumulatedFees[msg.sender];
        require(amount > 0, "No fees to claim");

        accumulatedFees[msg.sender] = 0;
        payable(msg.sender).transfer(amount);

        emit FeeClaimed(msg.sender, amount);
    }

    /**
     * @dev Cancel a listing (only if not currently rented)
     * @param listingId ID of the listing to cancel
     */
    function cancelListing(uint256 listingId) external {
        RentalListing storage listing = listings[listingId];
        require(listing.owner == msg.sender, "Not the listing owner");
        require(listing.isActive, "Listing already inactive");
        require(
            activeRentals[listingId].renter == address(0),
            "Cannot cancel listing with active rental"
        );

        listing.isActive = false;
        emit ListingCancelled(listingId);
    }

    /**
     * @dev Get listing details
     */
    function getListing(
        uint256 listingId
    )
        external
        view
        returns (
            address nftContract,
            uint256 tokenId,
            address owner,
            uint256 dailyFee,
            uint256 minDuration,
            uint256 maxDuration,
            bool isActive
        )
    {
        RentalListing memory listing = listings[listingId];
        return (
            listing.nftContract,
            listing.tokenId,
            listing.owner,
            listing.dailyFee,
            listing.minDuration,
            listing.maxDuration,
            listing.isActive
        );
    }

    /**
     * @dev Get active rental details
     */
    function getActiveRental(
        uint256 listingId
    )
        external
        view
        returns (
            address renter,
            uint256 startTime,
            uint256 endTime,
            uint256 totalFee,
            bool isReturned
        )
    {
        ActiveRental memory rental = activeRentals[listingId];
        return (
            rental.renter,
            rental.startTime,
            rental.endTime,
            rental.totalFee,
            rental.isReturned
        );
    }

    /**
     * @dev Check if a rental has expired
     */
    function isRentalExpired(uint256 listingId) external view returns (bool) {
        ActiveRental memory rental = activeRentals[listingId];
        if (rental.renter == address(0) || rental.isReturned) {
            return false;
        }
        return block.timestamp >= rental.endTime;
    }
}

