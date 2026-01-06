import { ethers } from "ethers";

const RENTAL_MARKET_ABI = [
  "function listAsset(address nftContract, uint256 tokenId, uint256 dailyFee, uint256 minDuration, uint256 maxDuration) external",
  "function rentAsset(uint256 listingId, uint256 duration) external payable",
  "function returnAsset(uint256 listingId) external",
  "function claimFee() external",
  "function cancelListing(uint256 listingId) external",
  "function getListing(uint256 listingId) external view returns (address nftContract, uint256 tokenId, address owner, uint256 dailyFee, uint256 minDuration, uint256 maxDuration, bool isActive)",
  "function getActiveRental(uint256 listingId) external view returns (address renter, uint256 startTime, uint256 endTime, uint256 totalFee, bool isReturned)",
  "function isRentalExpired(uint256 listingId) external view returns (bool)",
  "function accumulatedFees(address) external view returns (uint256)",
  "function listingCounter() external view returns (uint256)",
  "event AssetListed(uint256 indexed listingId, address indexed nftContract, uint256 indexed tokenId, address owner, uint256 dailyFee, uint256 minDuration, uint256 maxDuration)",
  "event AssetRented(uint256 indexed listingId, address indexed renter, uint256 startTime, uint256 endTime, uint256 totalFee)",
  "event AssetReturned(uint256 indexed listingId, address indexed renter, uint256 returnTime, bool premature)",
  "event FeeClaimed(address indexed owner, uint256 amount)",
  "event ListingCancelled(uint256 indexed listingId)",
];

const ERC721_ABI = [
  "function approve(address to, uint256 tokenId) external",
  "function setApprovalForAll(address operator, bool approved) external",
  "function ownerOf(uint256 tokenId) external view returns (address)",
  "function isApprovedForAll(address owner, address operator) external view returns (bool)",
  "function getApproved(uint256 tokenId) external view returns (address)",
];

export function getContractAddresses(chainId) {
  // Default to localhost addresses
  // These should match your deployment
  const chainIdNum = typeof chainId === 'string' ? parseInt(chainId) : Number(chainId);
  
  const addresses = {
    1337: {
      // Hardhat local
      rentalMarket:
        process.env.REACT_APP_RENTAL_MARKET_ADDRESS ||
        "0x5FbDB2315678afecb367f032d93F642f64180aa3",
      gameAsset:
        process.env.REACT_APP_GAME_ASSET_ADDRESS ||
        "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
    },
    31337: {
      // Hardhat (alternative)
      rentalMarket:
        process.env.REACT_APP_RENTAL_MARKET_ADDRESS ||
        "0x5FbDB2315678afecb367f032d93F642f64180aa3",
      gameAsset:
        process.env.REACT_APP_GAME_ASSET_ADDRESS ||
        "0xe7f1725E7734CE288F8367e1Bb143E90bb3F0512",
    },
    11155111: {
      // Sepolia
      rentalMarket: process.env.REACT_APP_RENTAL_MARKET_ADDRESS || "",
      gameAsset: process.env.REACT_APP_GAME_ASSET_ADDRESS || "",
    },
  };

  return addresses[chainIdNum] || addresses[1337];
}

export function getRentalMarketContract(address, provider) {
  return new ethers.Contract(address, RENTAL_MARKET_ABI, provider);
}

export function getERC721Contract(address, provider) {
  return new ethers.Contract(address, ERC721_ABI, provider);
}
