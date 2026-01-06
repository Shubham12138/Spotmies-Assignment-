import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { getRentalMarketContract } from "../utils/contracts";

function MyRentals({ provider, account, contracts, showToast }) {
  const [rentals, setRentals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [returning, setReturning] = useState({});

  useEffect(() => {
    if (contracts && provider && account) {
      loadMyRentals();
      const interval = setInterval(loadMyRentals, 10000); // Refresh every 10 seconds
      return () => clearInterval(interval);
    }
  }, [contracts, provider, account]);

  const loadMyRentals = async () => {
    try {
      setLoading(true);
      const contract = getRentalMarketContract(
        contracts.rentalMarket,
        provider
      );
      const listingCount = await contract.listingCounter();

      const myRentals = [];
      for (let i = 0; i < listingCount; i++) {
        try {
          const rental = await contract.getActiveRental(i);
          if (
            rental.renter.toLowerCase() === account.toLowerCase() &&
            !rental.isReturned
          ) {
            const listing = await contract.getListing(i);
            const isExpired = await contract.isRentalExpired(i);

            myRentals.push({
              listingId: i,
              nftContract: listing.nftContract,
              tokenId: listing.tokenId.toString(),
              owner: listing.owner,
              startTime: Number(rental.startTime),
              endTime: Number(rental.endTime),
              totalFee: ethers.formatEther(rental.totalFee),
              isExpired,
            });
          }
        } catch (err) {
          console.error(`Error loading rental ${i}:`, err);
        }
      }

      setRentals(myRentals);
      setLoading(false);
    } catch (err) {
      console.error("Error loading rentals:", err);
      setError("Failed to load rentals: " + err.message);
      setLoading(false);
      showToast("Failed to load rentals: " + err.message, "error");
    }
  };

  const handleReturn = async (listingId) => {
    try {
      setReturning({ ...returning, [listingId]: true });
      const signer = await provider.getSigner();
      const contract = getRentalMarketContract(contracts.rentalMarket, signer);
      
      showToast("Confirm the transaction in your wallet...", "info");
      const tx = await contract.returnAsset(listingId);
      
      showToast("Transaction sent! Waiting for confirmation...", "info");
      await tx.wait();
      
      showToast("Asset returned successfully! 🎉", "success");
      loadMyRentals();
    } catch (err) {
      console.error("Error returning asset:", err);
      const errorMsg = err.reason || err.message || "Transaction failed";
      showToast("Failed to return asset: " + errorMsg, "error");
    } finally {
      setReturning({ ...returning, [listingId]: false });
    }
  };

  const getTimeRemaining = (endTime) => {
    const now = Math.floor(Date.now() / 1000);
    const remaining = endTime - now;
    if (remaining <= 0) return "Expired";
    
    const days = Math.floor(remaining / 86400);
    const hours = Math.floor((remaining % 86400) / 3600);
    const minutes = Math.floor((remaining % 3600) / 60);
    if (days > 0) return `${days}d ${hours}h ${minutes}m left`;
    if (hours > 0) return `${hours}h ${minutes}m left`;
    return `${minutes}m left`;
  };

  if (!account) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="empty-state-icon">🔐</div>
          <h3>Wallet Not Connected</h3>
          <p>Please connect your wallet to view your rentals.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <div>Loading your rentals...</div>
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

  const expiredCount = rentals.filter((r) => r.isExpired).length;
  const activeCount = rentals.filter((r) => !r.isExpired).length;

  return (
    <div>
      <h2 className="section-title">🎮 My Active Rentals</h2>

      {/* Stats */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{rentals.length}</div>
          <div className="stat-label">Total Rentals</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{activeCount}</div>
          <div className="stat-label">Active</div>
        </div>
        <div className="stat-card">
          <div className="stat-value">{expiredCount}</div>
          <div className="stat-label">Expired</div>
        </div>
      </div>

      {rentals.length === 0 ? (
        <div className="card">
          <div className="empty-state">
            <div className="empty-state-icon">📭</div>
            <h3>No Active Rentals</h3>
            <p>You don't have any active rentals. Browse available assets to rent one!</p>
          </div>
        </div>
      ) : (
        <div className="grid">
          {rentals.map((rental) => (
            <div key={rental.listingId} className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start", marginBottom: "16px" }}>
                <h3 style={{ margin: 0, fontSize: "24px", color: "#333" }}>
                  🎮 Token #{rental.tokenId}
                </h3>
                {rental.isExpired ? (
                  <span className="badge badge-warning">Expired</span>
                ) : (
                  <span className="badge badge-success">Active</span>
                )}
              </div>

              <div style={{ marginBottom: "16px" }}>
                <p style={{ marginBottom: "8px", fontSize: "14px", color: "#6c757d" }}>
                  <strong style={{ color: "#333" }}>Owner:</strong>{" "}
                  <span style={{ fontFamily: "monospace" }}>
                    {rental.owner.slice(0, 8)}...{rental.owner.slice(-6)}
                  </span>
                </p>
                <p style={{ marginBottom: "8px", fontSize: "18px", fontWeight: "bold", color: "#667eea" }}>
                  💰 Paid: {rental.totalFee} ETH
                </p>
                <p style={{ marginBottom: "4px", fontSize: "13px", color: "#6c757d" }}>
                  <strong>Started:</strong> {new Date(rental.startTime * 1000).toLocaleString()}
                </p>
                <p style={{ marginBottom: "8px", fontSize: "13px", color: "#6c757d" }}>
                  <strong>Ends:</strong> {new Date(rental.endTime * 1000).toLocaleString()}
                </p>
              </div>

              <div
                style={{
                  marginTop: "16px",
                  padding: "16px",
                  borderRadius: "10px",
                  background: rental.isExpired
                    ? "linear-gradient(135deg, #fff3cd 0%, #ffeaa7 100%)"
                    : "linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%)",
                  borderLeft: rental.isExpired ? "4px solid #ffc107" : "4px solid #28a745",
                }}
              >
                <p style={{ marginBottom: "4px", fontWeight: "bold", color: rental.isExpired ? "#856404" : "#155724" }}>
                  {rental.isExpired ? "⏰ Expired" : "✓ Active"}
                </p>
                {rental.isExpired ? (
                  <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#856404" }}>
                    Return now to get a refund for unused time.
                  </p>
                ) : (
                  <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#155724", fontWeight: "600" }}>
                    ⏳ {getTimeRemaining(rental.endTime)}
                  </p>
                )}
              </div>

              <button
                className={rental.isExpired ? "btn btn-warning" : "btn btn-primary"}
                onClick={() => handleReturn(rental.listingId)}
                disabled={returning[rental.listingId]}
                style={{ marginTop: "16px", width: "100%" }}
              >
                {returning[rental.listingId] ? (
                  <>
                    <div className="spinner" style={{ width: "16px", height: "16px", borderWidth: "2px" }}></div>
                    Returning...
                  </>
                ) : (
                  <>🔙 Return Asset</>
                )}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default MyRentals;
