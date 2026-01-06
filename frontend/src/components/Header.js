import React from "react";
import { ethers } from "ethers";

function Header({ account, network, balance, onConnect, contracts }) {
  const formatAddress = (address) => {
    if (!address) return "";
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  const getNetworkName = (chainId) => {
    if (!chainId) return "Unknown";
    const networks = {
      1: "Ethereum",
      5: "Goerli",
      11155111: "Sepolia",
      1337: "Localhost",
      31337: "Hardhat",
    };
    return networks[chainId] || `Chain ${chainId}`;
  };

  const copyAddress = async () => {
    if (account) {
      await navigator.clipboard.writeText(account);
      // Could show a toast here if available
    }
  };

  return (
    <div className="header">
      <h1>
        <span>🎮</span>
        Game Asset Rental Marketplace
      </h1>
      <div className="account-info">
        {account ? (
          <>
            {network && (
              <div className="network-badge">
                {getNetworkName(Number(network.chainId))}
              </div>
            )}
            {balance !== null && (
              <div className="balance-display">
                {parseFloat(balance).toFixed(4)} ETH
              </div>
            )}
            <span
              className="account-address"
              onClick={copyAddress}
              style={{ cursor: "pointer" }}
              title="Click to copy address"
            >
              {formatAddress(account)}
            </span>
            <div
              style={{
                width: "10px",
                height: "10px",
                borderRadius: "50%",
                background: "#28a745",
                boxShadow: "0 0 10px rgba(40, 167, 69, 0.5)",
              }}
              title="Connected"
            ></div>
          </>
        ) : (
          <button className="btn btn-primary" onClick={onConnect}>
            <span>🔗</span>
            Connect Wallet
          </button>
        )}
      </div>
      {contracts && account && (
        <div
          style={{
            width: "100%",
            marginTop: "12px",
            padding: "12px",
            background: "rgba(102, 126, 234, 0.1)",
            borderRadius: "8px",
            fontSize: "12px",
            color: "#667eea",
            fontFamily: "monospace",
          }}
        >
          <div>
            <strong>Rental Market:</strong> {contracts.rentalMarket?.slice(0, 10)}...
            {contracts.rentalMarket?.slice(-8)}
          </div>
          <div>
            <strong>Game Asset:</strong> {contracts.gameAsset?.slice(0, 10)}...
            {contracts.gameAsset?.slice(-8)}
          </div>
        </div>
      )}
    </div>
  );
}

export default Header;
