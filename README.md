# ERC721 Game Asset Rental Marketplace

A decentralized marketplace for renting ERC721 game assets with time-based rental periods, fee management, and automatic expiry handling.

## Features

- **Smart Contract Rental System**: Secure Solidity contracts for listing and renting ERC721 assets
- **Time-based Rentals**: Configurable rental durations with daily fee structure
- **Automatic Expiry**: Rentals automatically expire and can be returned by anyone
- **Premature Returns**: Renters can return assets early and receive refunds for unused time
- **Fee Management**: Owners accumulate fees and can claim them at any time
- **React DApp**: Modern web interface for browsing, renting, and managing assets
- **MongoDB Indexing**: Backend service to index blockchain events for fast queries

## Project Structure

```
.
├── contracts/              # Solidity smart contracts
│   ├── RentalMarket.sol   # Main rental marketplace contract
│   └── GameAsset.sol      # Mock ERC721 contract for testing
├── test/                  # Hardhat tests
│   └── RentalMarket.test.js
├── scripts/               # Deployment scripts
│   └── deploy.js
├── frontend/              # React DApp
│   ├── src/
│   │   ├── components/    # React components
│   │   └── utils/         # Contract utilities
│   └── package.json
├── backend/               # Express.js API with MongoDB
│   ├── models/           # MongoDB models
│   ├── server.js         # Express server
│   └── indexer.js        # Blockchain event indexer
└── README.md
```

## Prerequisites

- Node.js (v18 or higher)
- npm or yarn
- MongoDB (local or cloud instance)
- MetaMask or compatible Web3 wallet
- Hardhat node or access to Ethereum network (Sepolia, etc.)

## Installation

### 1. Clone and Install Dependencies

```bash
# Install root dependencies (Hardhat)
npm install

# Install frontend dependencies
cd frontend
npm install
cd ..

# Install backend dependencies
cd backend
npm install
cd ..
```

### 2. Environment Setup

Create a `.env` file in the root directory:

```env
# Network Configuration
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_INFURA_KEY
PRIVATE_KEY=your_private_key_here
ETHERSCAN_API_KEY=your_etherscan_api_key_here

# MongoDB (for backend)
MONGODB_URI=mongodb://localhost:27017/rental-marketplace

# Frontend (create frontend/.env.local)
REACT_APP_RENTAL_MARKET_ADDRESS=your_deployed_address
REACT_APP_GAME_ASSET_ADDRESS=your_deployed_address
REACT_APP_RPC_URL=http://127.0.0.1:8545
REACT_APP_CHAIN_ID=1337

# Backend (create backend/.env)
RPC_URL=http://127.0.0.1:8545
RENTAL_MARKET_ADDRESS=your_deployed_address
API_URL=http://localhost:5000/api
PORT=5000
```

## Smart Contract Deployment

### Local Development

1. **Start Hardhat node**:
```bash
npx hardhat node
```

2. **Deploy contracts** (in a new terminal):
```bash
npm run deploy:local
```

3. **Copy deployment addresses** from `deployments/localhost.json` to your `.env` files

### Testnet Deployment (Sepolia)

1. **Configure network** in `hardhat.config.js` and `.env`

2. **Deploy**:
```bash
npm run deploy:sepolia
```

3. **Verify contracts** (automatic after deployment):
```bash
npx hardhat verify --network sepolia <CONTRACT_ADDRESS> <CONSTRUCTOR_ARGS>
```

## Running Tests

```bash
# Run all tests
npm test

# Run with coverage
npx hardhat coverage
```

### Test Coverage

The test suite covers:
- ✅ Asset listing functionality
- ✅ Rental creation and payment
- ✅ Rental expiry handling
- ✅ Premature returns with refunds
- ✅ Fee accumulation and claiming
- ✅ Edge cases and security checks

## Running the Application

### 1. Start MongoDB

```bash
# Local MongoDB
mongod

# Or use MongoDB Atlas (cloud)
# Update MONGODB_URI in backend/.env
```

### 2. Start Backend Server

```bash
cd backend
npm run dev
```

The API will be available at `http://localhost:5000`

### 3. Start Blockchain Indexer (Optional)

```bash
cd backend
node indexer.js
```

This will sync blockchain events to MongoDB for faster queries.

### 4. Start Frontend

```bash
cd frontend
npm start
```

The DApp will open at `http://localhost:3000`

## Usage Guide

### For Asset Owners

1. **Connect Wallet**: Click "Connect Wallet" and approve MetaMask connection
2. **Create Listing**:
   - Navigate to "Create Listing"
   - Enter NFT contract address and token ID
   - Set daily fee (in ETH)
   - Set minimum and maximum rental duration (in days)
   - Approve contract if needed
   - Submit transaction
3. **View Listings**: Check "My Listings" to see your active listings
4. **Claim Fees**: Accumulated fees can be claimed from "My Listings"

### For Renters

1. **Browse Assets**: View available listings on the home page
2. **Rent Asset**:
   - Select desired rental duration
   - Review total fee
   - Click "Rent Asset" and approve transaction
3. **View Rentals**: Check "My Rentals" for active rentals
4. **Return Asset**: Return early for a refund or wait for expiry

## Smart Contract Functions

### `listAsset()`
List an ERC721 asset for rent with specified fee and duration parameters.

### `rentAsset(uint256 listingId, uint256 duration)`
Rent an asset for a specified duration. Payment must cover the total fee.

### `returnAsset(uint256 listingId)`
Return a rented asset. Can be called by renter (premature return) or anyone after expiry.

### `claimFee()`
Claim accumulated rental fees as the asset owner.

### `cancelListing(uint256 listingId)`
Cancel an active listing (only if not currently rented).

## API Endpoints

### Listings
- `GET /api/listings` - Get all active listings
- `GET /api/listings/:id` - Get specific listing
- `GET /api/listings/owner/:address` - Get listings by owner
- `POST /api/listings/sync` - Sync listing from blockchain

### Rentals
- `GET /api/rentals` - Get all active rentals
- `GET /api/rentals/renter/:address` - Get rentals by renter
- `POST /api/rentals/sync` - Sync rental from blockchain

## Security Considerations

- ✅ Reentrancy protection using `ReentrancyGuard`
- ✅ Access control for owner-only functions
- ✅ Input validation for all parameters
- ✅ Safe ERC721 transfers using `safeTransferFrom`
- ✅ Refund handling for excess payments
- ✅ Time-based rental expiry checks

## Troubleshooting

### Contract Deployment Issues
- Ensure you have sufficient ETH for gas fees
- Check network configuration in `hardhat.config.js`
- Verify private key is set correctly in `.env`

### Frontend Connection Issues
- Ensure MetaMask is installed and connected
- Check that contract addresses match deployment
- Verify network chain ID matches (1337 for localhost)

### Backend Issues
- Ensure MongoDB is running
- Check MongoDB connection string
- Verify RPC URL is accessible

## Development

### Compile Contracts
```bash
npm run compile
```

### Run Tests
```bash
npm test
```

### Format Code
```bash
npx prettier --write "**/*.{js,sol}"
```

## License

MIT

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests
5. Submit a pull request

## Support

For issues and questions, please open an issue on GitHub.



