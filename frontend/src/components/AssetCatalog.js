import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { getRentalMarketContract } from "../utils/contracts";

function AssetCatalog({ provider, account, contracts, showToast }) {
  const [listings, setListings] = useState([]);
  const [filteredListings, setFilteredListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [renting, setRenting] = useState({});
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("all"); // all, available, rented

  useEffect(() => {
    if (contracts && provider) {
      loadListings();
      const interval = setInterval(loadListings, 10000); // Refresh every 10 seconds
      return () => clearInterval(interval);
    }
  }, [contracts, provider]);

  useEffect(() => {
    filterListings();
  }, [listings, searchTerm, filter]);

  const filterListings = () => {
    let filtered = listings;

    // Filter by status
    if (filter === "available") {
      filtered = filtered.filter((l) => !l.isRented);
    } else if (filter === "rented") {
      filtered = filtered.filter((l) => l.isRented);
    }

    // Filter by search term
    if (searchTerm) {
      filtered = filtered.filter(
        (l) =>
          l.tokenId.toLowerCase().includes(searchTerm.toLowerCase()) ||
          l.owner.toLowerCase().includes(searchTerm.toLowerCase()) ||
          l.dailyFee.includes(searchTerm)
      );
    }

    setFilteredListings(filtered);
  };

  const loadListings = async () => {
    try {
      setLoading(true);
      const contract = getRentalMarketContract(
        contracts.rentalMarket,
        provider
      );
      const listingCount = await contract.listingCounter();

      const listingsData = [];
      for (let i = 0; i < listingCount; i++) {
        try {
          const listing = await contract.getListing(i);
          const rental = await contract.getActiveRental(i);

          if (listing.isActive && !rental.isReturned) {
            listingsData.push({
              id: i,
              nftContract: listing.nftContract,
              tokenId: listing.tokenId.toString(),
              owner: listing.owner,
              dailyFee: ethers.formatEther(listing.dailyFee),
              minDuration: listing.minDuration.toString(),
              maxDuration: listing.maxDuration.toString(),
              isRented: rental.renter !== ethers.ZeroAddress,
              rental:
                rental.renter !== ethers.ZeroAddress
                  ? {
                      renter: rental.renter,
                      startTime: Number(rental.startTime),
                      endTime: Number(rental.endTime),
                      totalFee: ethers.formatEther(rental.totalFee),
                      isReturned: rental.isReturned,
                    }
                  : null,
            });
          }
        } catch (err) {
          console.error(`Error loading listing ${i}:`, err);
        }
      }

      setListings(listingsData);
      setLoading(false);
    } catch (err) {
      console.error("Error loading listings:", err);
      setError("Failed to load listings: " + err.message);
      setLoading(false);
      showToast("Failed to load listings: " + err.message, "error");
    }
  };

  const handleRent = async (listingId, duration) => {
    if (!account) {
      showToast("Please connect your wallet", "warning");
      return;
    }

    try {
      setRenting({ ...renting, [listingId]: true });
      const signer = await provider.getSigner();
      const contract = getRentalMarketContract(contracts.rentalMarket, signer);
      const listing = listings.find((l) => l.id === listingId);
      const totalFee = ethers.parseEther(
        (parseFloat(listing.dailyFee) * duration).toFixed(18)
      );

      showToast("Confirm the transaction in your wallet...", "info");
      const tx = await contract.rentAsset(listingId, duration, {
        value: totalFee,
      });
      
      showToast("Transaction sent! Waiting for confirmation...", "info");
      await tx.wait();

      showToast("Asset rented successfully! 🎉", "success");
      loadListings();
    } catch (err) {
      console.error("Error renting asset:", err);
      const errorMsg = err.reason || err.message || "Transaction failed";
      showToast("Failed to rent asset: " + errorMsg, "error");
    } finally {
      setRenting({ ...renting, [listingId]: false });
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <div>Loading listings...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="error">
        <span>⚠</span>
        <span>{error}</span>
      </div>
    );
  }

  const availableCount = listings.filter((l) => !l.isRented).length;
  const rentedCount = listings.filter((l) => l.isRented).length;

  return (
    <div>
      <h2 className="section-title">📦 Available Assets</h2>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{listings.length}</div>
          <div className="stat-label">Total Listings</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{availableCount}</div>
          <div className="stat-label">Available</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{rentedCount}</div>
          <div className="stat-label">Rented</div>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="search-container">
        <input
          type="text"
          className="input search-input"
          placeholder="🔍 Search by Token ID, Owner, or Fee..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      <div className="filter-container">
        <button
          className={`filter-btn ${filter === "all" ? "active" : ""}`}
          onClick={() => setFilter("all")}
        >
          All ({listings.length})
        </button>
        <button
          className={`filter-btn ${filter === "available" ? "active" : ""}`}
          onClick={() => setFilter("available")}
        >
          Available ({availableCount})
        </button>
        <button
          className={`filter-btn ${filter === "rented" ? "active" : ""}`}
          onClick={() => setFilter("rented")}
        >
          Rented ({rentedCount})
        </button>
      </div>

      {filteredListings.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">📭</div>
            <h3>No listings found</h3>
            <p>
              {searchTerm || filter !== "all"
                ? "Try adjusting your search or filter"
                : "No listings available. Be the first to create one!"}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid">
          {filteredListings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              account={account}
              onRent={handleRent}
              renting={renting[listing.id]}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function ListingCard({ listing, account, onRent, renting }) {
  const [duration, setDuration] = useState(parseInt(listing.minDuration));
  const isOwner =
    account && account.toLowerCase() === listing.owner.toLowerCase();
  const isRented = listing.isRented && listing.rental && !listing.rental.isReturned;

  const calculateTotalFee = () => {
    return (parseFloat(listing.dailyFee) * duration).toFixed(6);
  };

  const formatDate = (timestamp) => {
    return new Date(timestamp * 1000).toLocaleString();
  };

  const getTimeRemaining = (endTime) => {
    const now = Math.floor(Date.now() / 1000);
    const remaining = endTime - now;
    if (remaining <= 0) return "Expired";
    
    const days = Math.floor(remaining / 86400);
    const hours = Math.floor((remaining % 86400) / 3600);
    if (days > 0) return `${days}d ${hours}h left`;
    return `${hours}h left`;
  };

  return (
    <div className="card" style={{ position: "relative" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "16px" }}>
        <h3 style={{ margin: 0, fontSize: "24px", color: "#333" }}>
          🎮 Token #{listing.tokenId}
        </h3>
        {isRented ? (
          <span className="badge badge-danger">Rented</span>
        ) : (
          <span className="badge badge-success">Available</span>
        )}
      </div>

      <div style={{ marginBottom: "16px" }}>
        <p style={{ marginBottom: "8px", fontSize: "14px", color: "#6c757d" }}>
          <strong style={{ color: "#333" }}>Owner:</strong>{" "}
          <span style={{ fontFamily: "monospace" }}>
            {listing.owner.slice(0, 8)}...{listing.owner.slice(-6)}
          </span>
        </p>
        <p style={{ marginBottom: "8px", fontSize: "18px", fontWeight: "bold", color: "#667eea" }}>
          💰 {listing.dailyFee} ETH/day
        </p>
        <p style={{ marginBottom: "8px", fontSize: "14px", color: "#6c757d" }}>
          <strong style={{ color: "#333" }}>Duration:</strong> {listing.minDuration} - {listing.maxDuration} days
        </p>
      </div>

      {isRented ? (
        <div
          style={{
            marginTop: "16px",
            padding: "16px",
            background: "linear-gradient(135deg, #f8d7da 0%, #f5c6cb 100%)",
            borderRadius: "10px",
            borderLeft: "4px solid #dc3545",
          }}
        >
          <p style={{ marginBottom: "8px", fontWeight: "bold", color: "#721c24" }}>
            ⏰ Currently Rented
          </p>
          <p style={{ marginBottom: "4px", fontSize: "13px", color: "#721c24" }}>
            <strong>Renter:</strong> {listing.rental.renter.slice(0, 8)}...{listing.rental.renter.slice(-6)}
          </p>
          <p style={{ marginBottom: "4px", fontSize: "13px", color: "#721c24" }}>
            <strong>Ends:</strong> {formatDate(listing.rental.endTime)}
          </p>
          <p style={{ margin: 0, fontSize: "13px", color: "#721c24", fontWeight: "600" }}>
            ⏳ {getTimeRemaining(listing.rental.endTime)}
          </p>
        </div>
      ) : !isOwner ? (
        <div style={{ marginTop: "16px" }}>
          <label style={{ marginBottom: "8px", display: "block" }}>
            Rental Duration (days)
          </label>
          <input
            type="number"
            className="input"
            min={listing.minDuration}
            max={listing.maxDuration}
            value={duration}
            onChange={(e) =>
              setDuration(parseInt(e.target.value) || listing.minDuration)
            }
            placeholder="Duration (days)"
          />
          <div
            style={{
              padding: "12px",
              background: "linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%)",
              borderRadius: "8px",
              marginBottom: "16px",
              textAlign: "center",
            }}
          >
            <p style={{ margin: 0, fontSize: "14px", color: "#155724" }}>
              <strong>Total Cost:</strong>
            </p>
            <p style={{ margin: "4px 0 0", fontSize: "24px", fontWeight: "bold", color: "#155724" }}>
              {calculateTotalFee()} ETH
            </p>
          </div>
          <button
            className="btn btn-primary"
            onClick={() => onRent(listing.id, duration)}
            disabled={
              renting ||
              duration < parseInt(listing.minDuration) ||
              duration > parseInt(listing.maxDuration)
            }
            style={{ width: "100%" }}
          >
            {renting ? (
              <>
                <div className="spinner" style={{ width: "16px", height: "16px", borderWidth: "2px" }}></div>
                Renting...
              </>
            ) : (
              <>🚀 Rent Asset</>
            )}
          </button>
        </div>
      ) : (
        <div
          style={{
            marginTop: "16px",
            padding: "16px",
            background: "linear-gradient(135deg, #d1ecf1 0%, #bee5eb 100%)",
            borderRadius: "10px",
            textAlign: "center",
          }}
        >
          <p style={{ margin: 0, color: "#0c5460", fontWeight: "600" }}>
            👤 This is your listing
          </p>
        </div>
      )}
    </div>
  );
}

export default AssetCatalog;
