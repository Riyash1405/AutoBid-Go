import React, { useState } from "react";
import "./HomePage.css";
import LoginPopup from "./LoginPopup";
import ForgotPasswordPopup from "./ForgotPasswordPopup";
import PasswordRequests from "./PasswordRequests";

const HomePage = () => {
  const [openPopup, setOpenPopup] = useState(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [showPasswordRequests, setShowPasswordRequests] = useState(false);

  return (
    <div className="homepage-container">
      <div className="auth-box">
        {/* Welcome Section with Logo */}
        <div className="welcome-section">
          <div className="logo-container">
            <span role="img" aria-label="hammer" className="bid-hammer-logo">
              🔨
            </span>
            <h1>Welcome to VehicleShop</h1>
          </div>
          <p>
            Your journey to finding the perfect vehicle starts here. Connect
            with trusted sellers and buyers in our secure marketplace.
          </p>
        </div>

        {/* Login Section */}
        <div className="login-section">
          <h2 className="login-title">Login to Your Account</h2>
          <div className="login-options">
            <button onClick={() => setOpenPopup("buyer")}>
              Login as Buyer
            </button>
            <button onClick={() => setOpenPopup("seller")}>
              Login as Seller
            </button>
            <button onClick={() => setOpenPopup("representative")}>
              Login as Customer Representative
            </button>
            {/* Added Admin Login Button */}
            <button onClick={() => setOpenPopup("admin")}>
              Login as Admin
            </button>
          </div>
        </div>
      </div>

      {/* Popup Handling */}
      {openPopup === "buyer" && (
        <LoginPopup userType="Buyer" onClose={() => setOpenPopup(null)}  onForgotPassword={() => setShowForgotPassword(true)}
        />
      )}
      {openPopup === "seller" && (
        <LoginPopup userType="Seller" onClose={() => setOpenPopup(null)} onForgotPassword={() => setShowForgotPassword(true)}/>
      )}
      {openPopup === "representative" && (
        <LoginPopup
          userType="Customer Representative"
          onClose={() => setOpenPopup(null)}
          redirectTo="/customer-representative"
        />
      )}
      {/* Added Admin Popup Handling */}
      {openPopup === "admin" && (
        <LoginPopup
          userType="Admin"
          onClose={() => setOpenPopup(null)}
          redirectTo="/admin"
        />
      )}
       {showForgotPassword && (
        <ForgotPasswordPopup onClose={() => setShowForgotPassword(false)} />
      )}
      {showPasswordRequests && (
        <PasswordRequests onClose={() => setShowPasswordRequests(false)} />
      )}
    </div>
  );
};

export default HomePage;
