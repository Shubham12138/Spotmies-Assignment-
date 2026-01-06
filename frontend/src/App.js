import React, { useState, useEffect, useCallback } from "react";
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from "react-router-dom";
import { ethers } from "ethers";
import "./App.css";
import { getContractAddresses } from "./utils/contracts";
import Header from "./components/Header";
import AssetCatalog from "./components/AssetCatalog";
import MyListings from "./components/MyListings";
import MyRentals from "./components/MyRentals";
import CreateListing from "./components/CreateListing";
import ToastContainer from "./components/ToastContainer";

function Navigation() {
  const location = useLocation();
  
  return (
    <nav className="nav-container">
      <Link
        to="/"
        className={`nav-link ${location.pathname === "/" ? "active" : ""}`}
      >
        🏠 Browse Assets
      </Link>
      <Link
        to="/my-listings"
        className={`nav-link ${location.pathname === "/my-listings" ? "active" : ""}`}
      >
        📋 My Listings
      </Link>
      <Link
        to="/my-rentals"
        className={`nav-link ${location.pathname === "/my-rentals" ? "active" : ""}`}
      >
        🎮 My Rentals
      </Link>
      <Link
        to="/create-listing"
        className={`nav-link ${location.pathname === "/create-listing" ? "active" : ""}`}
      >
        ➕ Create Listing
      </Link>
    </nav>
  );
}

function App() {
  const [account, setAccount] = useState(null);
  const [provider, setProvider] = useState(null);
  const [contracts, setContracts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [network, setNetwork] = useState(null);
  const [balance, setBalance] = useState(null);
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((message, type = "info", duration = 5000) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, message, type, duration }]);
  }, []);

  const removeToast = useCallback((id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  }, []);

  useEffect(() => {
    connectWallet();
    
    // Listen for account changes
    if (window.ethereum) {
      window.ethereum.on("accountsChanged", (accounts) => {
        if (accounts.length > 0) {
          setAccount(accounts[0]);
          loadNetworkInfo();
        } else {
          setAccount(null);
        }
      });

      window.ethereum.on("chainChanged", () => {
        window.location.reload();
      });
    }
  }, []);

  const loadNetworkInfo = async () => {
    if (provider && account) {
      try {
        const networkInfo = await provider.getNetwork();
        setNetwork(networkInfo);
        
        const balanceWei = await provider.getBalance(account);
        setBalance(ethers.formatEther(balanceWei));
      } catch (err) {
        console.error("Error loading network info:", err);
      }
    }
  };

  useEffect(() => {
    if (provider && account) {
      loadNetworkInfo();
      const interval = setInterval(loadNetworkInfo, 30000); // Update every 30 seconds
      return () => clearInterval(interval);
    }
  }, [provider, account]);

  const connectWallet = async () => {
    try {
      if (typeof window.ethereum !== "undefined") {
        const provider = new ethers.BrowserProvider(window.ethereum);
        const accounts = await provider.send("eth_requestAccounts", []);

        setProvider(provider);
        setAccount(accounts[0]);

        // Load contracts
        const network = await provider.getNetwork();
        const addresses = getContractAddresses(Number(network.chainId) || network.chainId.toString());
        
        if (!addresses.rentalMarket || !addresses.gameAsset) {
          setError("Contracts not deployed on this network. Please switch to localhost (Chain ID: 1337) or update contract addresses.");
          setLoading(false);
          showToast("Contracts not found on this network", "warning");
          return;
        }
        
        setContracts(addresses);
        setLoading(false);
        showToast("Wallet connected successfully!", "success", 3000);
      } else {
        setError("Please install MetaMask or another Web3 wallet");
        setLoading(false);
      }
    } catch (err) {
      console.error("Error connecting wallet:", err);
      const errorMsg = err.code === 4001 
        ? "Please connect your wallet in MetaMask" 
        : "Failed to connect wallet: " + err.message;
      setError(errorMsg);
      setLoading(false);
      showToast(errorMsg, "error");
    }
  };

  if (loading) {
    return (
      <div className="loading">
        <div className="spinner"></div>
        <div>Connecting to wallet...</div>
      </div>
    );
  }

  if (error && !account) {
    return (
      <div className="container">
        <div className="error">
          <span>⚠</span>
          <span>{error}</span>
        </div>
        <button className="btn btn-primary" onClick={connectWallet}>
          🔄 Retry Connection
        </button>
      </div>
    );
  }

  return (
    <Router>
      <div className="App">
        <ToastContainer toasts={toasts} removeToast={removeToast} />
        <Header 
          account={account} 
          network={network}
          balance={balance}
          onConnect={connectWallet}
          contracts={contracts}
        />
        <div className="container">
          <Navigation />

          <Routes>
            <Route
              path="/"
              element={
                <AssetCatalog
                  provider={provider}
                  account={account}
                  contracts={contracts}
                  showToast={showToast}
                />
              }
            />
            <Route
              path="/my-listings"
              element={
                <MyListings
                  provider={provider}
                  account={account}
                  contracts={contracts}
                  showToast={showToast}
                />
              }
            />
            <Route
              path="/my-rentals"
              element={
                <MyRentals
                  provider={provider}
                  account={account}
                  contracts={contracts}
                  showToast={showToast}
                />
              }
            />
            <Route
              path="/create-listing"
              element={
                <CreateListing
                  provider={provider}
                  account={account}
                  contracts={contracts}
                  showToast={showToast}
                />
              }
            />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;
