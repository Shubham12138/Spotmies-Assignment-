import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { getRentalMarketContract } from "../utils/contracts";

function MyListings({ provider, account, contracts, showToast }) {
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [claiming, setClaiming] = useState(false);

  useEffect(() => {
    if (contracts && provider && account) {
      loadMyListings();
      const interval = setInterval(loadMyListings, 10000); // Refresh every 10 seconds
      return () => clearInterval(interval);
    }
  }, [contracts, provider, account]);

  const loadMyListings = async () => {
    try {
      setLoading(true);
      const contract = getRentalMarketContract(
        contracts.rentalMarket,
        provider
      );
      const listingCount = await contract.listingCounter();

      const myListings = [];
      for (let i = 0; i < listingCount; i++) {
        try {
          const listing = await contract.getListing(i);
          if (listing.owner.toLowerCase() === account.toLowerCase()) {
            const rental = await contract.getActiveRental(i);
            myListings.push({
              id: i,
              nftContract: listing.nftContract,
              tokenId: listing.tokenId.toString(),
              dailyFee: ethers.formatEther(listing.dailyFee),
              minDuration: listing.minDuration.toString(),
              maxDuration: listing.maxDuration.toString(),
              isActive: listing.isActive,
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

      setListings(myListings);
      setLoading(false);
    } catch (err) {
      console.error("Error loading listings:", err);
      setError("Failed to load listings: " + err.message);
      setLoading(false);
      showToast("Failed to load listings: " + err.message, "error");
    }
  };

  const handleClaimFee = async () => {
    try {
      setClaiming(true);
      const signer = await provider.getSigner();
      const contract = getRentalMarketContract(contracts.rentalMarket, signer);
      
      showToast("Confirm the transaction in your wallet...", "info");
      const tx = await contract.claimFee();
      
      showToast("Transaction sent! Waiting for confirmation...", "info");
      await tx.wait();
      
      showToast("Fees claimed successfully! 💰", "success");
      loadMyListings();
    } catch (err) {
      console.error("Error claiming fees:", err);
      const errorMsg = err.reason || err.message || "Transaction failed";
      showToast("Failed to claim fees: " + errorMsg, "error");
    } finally {
      setClaiming(false);
    }
  };

  const handleCancelListing = async (listingId) => {
    if (!window.confirm("Are you sure you want to cancel this listing?")) {
      return;
    }

    try {
      const signer = await provider.getSigner();
      const contract = getRentalMarketContract(contracts.rentalMarket, signer);
      
      showToast("Confirm the transaction in your wallet...", "info");
      const tx = await contract.cancelListing(listingId);
      
      showToast("Transaction sent! Waiting for confirmation...", "info");
      await tx.wait();
      
      showToast("Listing cancelled successfully! ✓", "success");
      loadMyListings();
    } catch (err) {
      console.error("Error cancelling listing:", err);
      const errorMsg = err.reason || err.message || "Transaction failed";
      showToast("Failed to cancel listing: " + errorMsg, "error");
    }
  };

  const getAccumulatedFees = async () => {
    try {
      const contract = getRentalMarketContract(
        contracts.rentalMarket,
        provider
      );
      const fees = await contract.accumulatedFees(account);
      return ethers.formatEther(fees);
    } catch (err) {
      console.error("Error getting fees:", err);
      return "0";
    }
  };

  useEffect(() => {
    if (account && contracts) {
      getAccumulatedFees().then((fees) => {
        // Could set this in state if needed
      });
    }
  }, [account, contracts]);

  if (!account) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="empty-state-icon">🔐</div>
          <h3>Wallet Not Connected</h3>
          <p>Please connect your wallet to view your listings.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <div>Loading your listings...</div>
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

  const activeListings = listings.filter((l) => l.isActive).length;
  const rentedListings = listings.filter((l) => l.rental && !l.rental.isReturned).length;

  return (
    <div>
      <h2 className="section-title">📋 My Listings</h2>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{listings.length}</div>
          <div className="stat-label">Total Listings</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{activeListings}</div>
          <div className="stat-label">Active</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{rentedListings}</div>
          <div className="stat-label">Currently Rented</div>
        </div>
      </div>

      <div className="card" style={{ marginBottom: "24px", background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)", color: "white" }}>
        <h3 style={{ color: "white", marginBottom: "16px" }}>💰 Accumulated Fees</h3>
        <FeeDisplay
          provider={provider}
          account={account}
          contracts={contracts}
        />
        <button
          className="btn btn-success"
          onClick={handleClaimFee}
          disabled={claiming}
          style={{ marginTop: "16px", background: "white", color: "#667eea" }}
        >
          {claiming ? (
            <>
              <div className="spinner" style={{ width: "16px", height: "16px", borderWidth: "2px", borderTopColor: "#667eea" }}></div>
              Claiming...
            </>
          ) : (
            <>💸 Claim Fees</>
          )}
        </button>
      </div>

      {listings.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">📭</div>
            <h3>No Listings Yet</h3>
            <p>You haven't created any listings yet. Create your first listing to start earning!</p>
          </div>
        </div>
      ) : (
        <div className="grid">
          {listings.map((listing) => (
            <div key={listing.id} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "16px" }}>
                <h3 style={{ margin: 0, fontSize: "24px", color: "#333" }}>
                  🎮 Token #{listing.tokenId}
                </h3>
                {listing.isActive ? (
                  <span className="badge badge-success">Active</span>
                ) : (
                  <span className="badge badge-danger">Cancelled</span>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <p style={{ marginBottom: "8px", fontSize: "18px", fontWeight: "bold", color: "#667eea" }}>
                  💰 {listing.dailyFee} ETH/day
                </p>
                <p style={{ marginBottom: "8px", fontSize: "14px", color: "#6c757d" }}>
                  <strong style={{ color: "#333" }}>Duration:</strong> {listing.minDuration} - {listing.maxDuration} days
                </p>
              </div>

              {listing.rental && !listing.rental.isReturned ? (
                <div
                  style={{
                    marginTop: "16px",
                    padding: "16px",
                    background: "linear-gradient(135deg, #d1ecf1 0%, #bee5eb 100%)",
                    borderRadius: "10px",
                    borderLeft: "4px solid #17a2b8",
                  }}
                >
                  <p style={{ marginBottom: "8px", fontWeight: "bold", color: "#0c5460" }}>
                    ⏰ Currently Rented
                  </p>
                  <p style={{ marginBottom: "4px", fontSize: "13px", color: "#0c5460" }}>
                    <strong>Renter:</strong> {listing.rental.renter.slice(0, 8)}...{listing.rental.renter.slice(-6)}
                  </p>
                  <p style={{ marginBottom: "4px", fontSize: "13px", color: "#0c5460" }}>
                    <strong>Ends:</strong> {new Date(listing.rental.endTime * 1000).toLocaleString()}
                  </p>
                  <p style={{ margin: 0, fontSize: "13px", color: "#0c5460", fontWeight: "600" }}>
                    💵 Fee: {listing.rental.totalFee} ETH
                  </p>
                </div>
              ) : (
                <div
                  style={{
                    marginTop: "16px",
                    padding: "16px",
                    background: "linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%)",
                    borderRadius: "10px",
                    textAlign: "center",
                  }}
                >
                  <p style={{ margin: 0, color: "#155724", fontWeight: "600" }}>
                    ✓ Available for rent
                  </p>
                </div>
              )}

              {listing.isActive && !listing.rental && (
                <button
                  className="btn btn-danger"
                  onClick={() => handleCancelListing(listing.id)}
                  style={{ marginTop: "16px", width: "100%" }}
                >
                  🗑️ Cancel Listing
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FeeDisplay({ provider, account, contracts }) {
  const [fees, setFees] = useState("0");

  useEffect(() => {
    const loadFees = async () => {
      try {
        const contract = getRentalMarketContract(
          contracts.rentalMarket,
          provider
        );
        const accumulated = await contract.accumulatedFees(account);
        setFees(ethers.formatEther(accumulated));
      } catch (err) {
        console.error("Error loading fees:", err);
      }
    };

    if (account && contracts) {
      loadFees();
      const interval = setInterval(loadFees, 5000);
      return () => clearInterval(interval);
    }
  }, [account, contracts, provider]);

  return (
    <p style={{ fontSize: "48px", fontWeight: "bold", color: "white", margin: "16px 0" }}>
      {parseFloat(fees).toFixed(6)} ETH
    </p>
  );
}

export default MyListings;
