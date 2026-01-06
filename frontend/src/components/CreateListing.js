import React, { useState, useEffect } from "react";
import { ethers } from "ethers";
import { getRentalMarketContract, getERC721Contract } from "../utils/contracts";

function CreateListing({ provider, account, contracts, showToast }) {
  const [formData, setFormData] = useState({
    nftContract: contracts?.gameAsset || "",
    tokenId: "",
    dailyFee: "",
    minDuration: "",
    maxDuration: "",
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [checkingOwnership, setCheckingOwnership] = useState(false);
  const [tokenOwner, setTokenOwner] = useState(null);
  const [approvalStatus, setApprovalStatus] = useState(null);

  useEffect(() => {
    if (contracts?.gameAsset && !formData.nftContract) {
      setFormData((prev) => ({
        ...prev,
        nftContract: contracts.gameAsset,
      }));
    }
  }, [contracts]);

  const checkTokenOwnership = async () => {
    if (!formData.nftContract || !formData.tokenId || !account || !provider) {
      return;
    }

    try {
      setCheckingOwnership(true);
      const nftContract = getERC721Contract(formData.nftContract, provider);
      const owner = await nftContract.ownerOf(formData.tokenId);
      setTokenOwner(owner.toLowerCase());

      // Check approval
      const approved = await nftContract.getApproved(formData.tokenId);
      const isApprovedForAll = await nftContract.isApprovedForAll(
        account,
        contracts.rentalMarket
      );

      const isApproved =
        approved.toLowerCase() === contracts.rentalMarket.toLowerCase() ||
        isApprovedForAll;
      setApprovalStatus(isApproved);
    } catch (err) {
      console.error("Error checking ownership:", err);
      setTokenOwner(null);
      setApprovalStatus(null);
    } finally {
      setCheckingOwnership(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (formData.nftContract && formData.tokenId && account && contracts) {
        checkTokenOwnership();
      } else {
        setTokenOwner(null);
        setApprovalStatus(null);
      }
    }, 500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.nftContract, formData.tokenId, account, contracts]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
    setError(null);
    setSuccess(null);
  };

  const handleApprove = async () => {
    if (!account || !provider) {
      showToast("Please connect your wallet", "warning");
      return;
    }

    try {
      setLoading(true);
      const nftContract = getERC721Contract(formData.nftContract, provider);
      const signer = await provider.getSigner();

      showToast("Confirm approval in your wallet...", "info");
      const approveTx = await nftContract
        .connect(signer)
        .approve(contracts.rentalMarket, formData.tokenId);
      
      showToast("Waiting for approval confirmation...", "info");
      await approveTx.wait();

      setApprovalStatus(true);
      showToast("Token approved successfully! ✅", "success");
    } catch (err) {
      console.error("Error approving token:", err);
      showToast("Failed to approve token: " + (err.reason || err.message), "error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!account) {
      setError("Please connect your wallet");
      showToast("Please connect your wallet", "warning");
      return;
    }

    try {
      setLoading(true);

      // Validate inputs
      if (
        !formData.nftContract ||
        !formData.tokenId ||
        !formData.dailyFee ||
        !formData.minDuration ||
        !formData.maxDuration
      ) {
        setError("Please fill in all fields");
        showToast("Please fill in all fields", "warning");
        setLoading(false);
        return;
      }

      if (parseInt(formData.minDuration) > parseInt(formData.maxDuration)) {
        setError("Minimum duration must be less than maximum duration");
        showToast("Minimum duration must be less than maximum duration", "warning");
        setLoading(false);
        return;
      }

      const nftContract = getERC721Contract(formData.nftContract, provider);
      const signer = await provider.getSigner();

      // Check ownership
      const owner = await nftContract.ownerOf(formData.tokenId);
      if (owner.toLowerCase() !== account.toLowerCase()) {
        setError("You are not the owner of this token");
        showToast("You are not the owner of this token", "error");
        setLoading(false);
        return;
      }

      // Check approval
      const approved = await nftContract.getApproved(formData.tokenId);
      const isApprovedForAll = await nftContract.isApprovedForAll(
        account,
        contracts.rentalMarket
      );

      if (
        approved.toLowerCase() !== contracts.rentalMarket.toLowerCase() &&
        !isApprovedForAll
      ) {
        setError("Please approve the rental market to transfer your token");
        showToast("Token needs approval first", "warning");
        setLoading(false);
        return;
      }

      // Create listing
      const rentalMarket = getRentalMarketContract(
        contracts.rentalMarket,
        signer
      );
      const dailyFee = ethers.parseEther(formData.dailyFee);
      const minDuration = parseInt(formData.minDuration);
      const maxDuration = parseInt(formData.maxDuration);

      showToast("Confirm the transaction in your wallet...", "info");
      const tx = await rentalMarket.listAsset(
        formData.nftContract,
        formData.tokenId,
        dailyFee,
        minDuration,
        maxDuration
      );

      showToast("Transaction sent! Waiting for confirmation...", "info");
      await tx.wait();
      
      setSuccess("Listing created successfully!");
      showToast("Listing created successfully! 🎉", "success");

      // Reset form
      setFormData({
        nftContract: contracts?.gameAsset || "",
        tokenId: "",
        dailyFee: "",
        minDuration: "",
        maxDuration: "",
      });
      setTokenOwner(null);
      setApprovalStatus(null);
    } catch (err) {
      console.error("Error creating listing:", err);
      const errorMsg = err.reason || err.message || "Transaction failed";
      setError("Failed to create listing: " + errorMsg);
      showToast("Failed to create listing: " + errorMsg, "error");
    } finally {
      setLoading(false);
    }
  };

  if (!account) {
    return (
      <div className="card">
        <div className="empty-state">
          <div className="empty-state-icon">🔐</div>
          <h3>Wallet Not Connected</h3>
          <p>Please connect your wallet to create a listing.</p>
        </div>
      </div>
    );
  }

  const isOwner = tokenOwner === account?.toLowerCase();

  return (
    <div>
      <h2 className="section-title">➕ Create New Listing</h2>

      <div className="card" style={{ maxWidth: "700px", margin: "0 auto" }}>
        {error && (
          <div className="error">
            <span>⚠</span>
            <span>{error}</span>
          </div>
        )}
        {success && (
          <div className="success">
            <span>✓</span>
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <label>
            NFT Contract Address:
            <input
              type="text"
              name="nftContract"
              className="input"
              value={formData.nftContract}
              onChange={handleChange}
              placeholder="0x..."
              required
            />
            {contracts?.gameAsset && (
              <div
                style={{
                  fontSize: "12px",
                  color: "#667eea",
                  marginTop: "-12px",
                  marginBottom: "12px",
                  cursor: "pointer",
                }}
                onClick={() =>
                  setFormData({ ...formData, nftContract: contracts.gameAsset })
                }
              >
                Use GameAsset contract ({contracts.gameAsset.slice(0, 10)}...)
              </div>
            )}
          </label>

          <label>
            Token ID:
            <input
              type="number"
              name="tokenId"
              className="input"
              value={formData.tokenId}
              onChange={handleChange}
              placeholder="0"
              min="0"
              required
            />
            {checkingOwnership && formData.tokenId && (
              <div style={{ fontSize: "12px", color: "#17a2b8", marginTop: "-12px", marginBottom: "12px" }}>
                ⏳ Checking ownership...
              </div>
            )}
            {tokenOwner !== null && (
              <div
                style={{
                  fontSize: "12px",
                  marginTop: "-12px",
                  marginBottom: "12px",
                  padding: "8px",
                  borderRadius: "6px",
                  background: isOwner ? "#d4edda" : "#f8d7da",
                  color: isOwner ? "#155724" : "#721c24",
                }}
              >
                {isOwner ? (
                  <>✓ You own this token</>
                ) : (
                  <>✕ Owner: {tokenOwner.slice(0, 8)}...{tokenOwner.slice(-6)}</>
                )}
              </div>
            )}
          </label>

          {isOwner && approvalStatus !== null && !approvalStatus && (
            <div className="warning" style={{ marginBottom: "16px" }}>
              <span>⚠</span>
              <span>
                This token needs to be approved before listing.{" "}
                <button
                  type="button"
                  onClick={handleApprove}
                  className="btn btn-success"
                  style={{ padding: "6px 12px", fontSize: "14px", marginLeft: "12px" }}
                  disabled={loading}
                >
                  Approve Token
                </button>
              </span>
            </div>
          )}

          {approvalStatus && (
            <div className="success" style={{ marginBottom: "16px" }}>
              <span>✓</span>
              <span>Token is approved and ready to list!</span>
            </div>
          )}

          <label>
            Daily Fee (ETH):
            <input
              type="number"
              name="dailyFee"
              className="input"
              value={formData.dailyFee}
              onChange={handleChange}
              placeholder="0.1"
              step="0.001"
              min="0"
              required
            />
            {formData.dailyFee && formData.maxDuration && (
              <div style={{ fontSize: "12px", color: "#6c757d", marginTop: "-12px", marginBottom: "12px" }}>
                Max rental: {(parseFloat(formData.dailyFee) * parseFloat(formData.maxDuration)).toFixed(6)} ETH
              </div>
            )}
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
            <label>
              Minimum Duration (days):
              <input
                type="number"
                name="minDuration"
                className="input"
                value={formData.minDuration}
                onChange={handleChange}
                placeholder="1"
                min="1"
                required
              />
            </label>

            <label>
              Maximum Duration (days):
              <input
                type="number"
                name="maxDuration"
                className="input"
                value={formData.maxDuration}
                onChange={handleChange}
                placeholder="30"
                min="1"
                required
              />
            </label>
          </div>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !isOwner || !approvalStatus}
            style={{ width: "100%", marginTop: "12px" }}
          >
            {loading ? (
              <>
                <div className="spinner" style={{ width: "16px", height: "16px", borderWidth: "2px" }}></div>
                Creating Listing...
              </>
            ) : (
              <>🚀 Create Listing</>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}

export default CreateListing;
