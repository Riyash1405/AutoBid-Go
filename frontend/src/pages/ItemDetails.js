import React, { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate, NavLink } from "react-router-dom";
import "./ItemDetails.css";

const ItemDetail = () => {
  const { itemId } = useParams();
  const navigate = useNavigate();

  const [auction, setAuction] = useState(null);
  const [currentBid, setCurrentBid] = useState(0);
  const [currentBidOwner, setCurrentBidOwner] = useState(null);
  const [autoBidLimit, setAutoBidLimit] = useState("");
  const [alert, setAlert] = useState("");
  const [reservePrice, setReservePrice] = useState(0);
  const [userRole, setUserRole] = useState(null);

  const myUserId = Number(localStorage.getItem("userId"));

  // Fetch user role
  const fetchUserRole = useCallback(async () => {
    try {
      const res = await fetch(`http://localhost:8080/auth/profile/${myUserId}`, {
        credentials: "include",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });
      if (!res.ok) throw new Error(`Fetch role failed: ${res.status}`);
      const data = await res.json();
      setUserRole(data.role?.toLowerCase() || "");
    } catch (err) {
      console.error("Error fetching user role:", err);
      setAlert("Unable to verify user permissions.");
    }
  }, [myUserId]);

  // Load auction summary
  const fetchAuction = useCallback(async () => {
    try {
      const res = await fetch(
        "http://localhost:8080/auth/auction-items/summary",
        {
          credentials: "include",
          headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`,
          },
        }
      );
      if (!res.ok) throw new Error(`Fetch failed: ${res.status}`);
      const data = await res.json();
      const item = data.find((i) => String(i.auctionId || i.id) === itemId);
      if (!item) throw new Error("Item not found");
      setAuction(item);

      // Initialize bid/reserve
      const initBid = Number(
        item.currentBid ?? item.starting_price ?? item.startingPrice ?? 0
      );
      setCurrentBid(initBid);
      setCurrentBidOwner(item.currentBidUserId ?? null);
      setReservePrice(
        Number(item.reserve_price ?? item.reservePrice ?? initBid)
      );

      // Log auction data for debugging
      console.log("Fetched auction:", item);
    } catch (err) {
      console.error(err);
      setAlert("Unable to load item details.");
    }
  }, [itemId]);

  useEffect(() => {
    if (!myUserId) {
      setAlert("Please log in to view this page.");
      navigate("/login");
      return;
    }
    fetchUserRole();
    fetchAuction();
    const interval = setInterval(fetchAuction, 10000);
    return () => clearInterval(interval);
  }, [fetchAuction, fetchUserRole, myUserId, navigate]);

  if (!auction) {
    return <div className="item-detail">Loading item details…</div>;
  }

  // Parse times & increments
  const startTime = new Date(auction.start_time ?? auction.startTime);
  const closeTime = new Date(auction.closing_time ?? auction.closingTime);
  const now = new Date();
  const rawInc = auction.bid_increment ?? auction.bidIncrement;
  const increment = Number(rawInc) > 0 ? Number(rawInc) : 0;

  // Update auction record on server
  const updateAuctionTable = async (newBid, newReserve) => {
    const token = localStorage.getItem("token");
    if (!myUserId || !token) {
      setAlert("You must be logged in to update the auction.");
      navigate("/login");
      return false;
    }
    const payload = {
      auction_id: Number(itemId),
      current_bid: newBid,
      reserve_price: newReserve,
    };
    try {
      const res = await fetch(
        "http://localhost:8080/auth/auction-items/update",
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          credentials: "include",
          body: JSON.stringify(payload),
        }
      );
      return res.ok;
    } catch (err) {
      console.error(err);
      return false;
    }
  };

  // Place a single bid
  const placeBidController = async (newBid, newReserve) => {
    const token = localStorage.getItem("token");
    if (!myUserId || !token) {
      setAlert("You must be logged in to place a bid.");
      navigate("/login");
      return false;
    }
    const payload = {
      auction_id: Number(itemId),
      buyer_id: myUserId,
      bid_time: new Date().toISOString(),
      bid_amount: newBid,
      reserve_price: newReserve,
    };
    try {
      const res = await fetch("http://localhost:8080/auth/bids", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      if (res.ok) return true;

      // Check if response has JSON content
      const contentType = res.headers.get("Content-Type");
      let errorMessage = `Failed to place bid: ${res.status} ${res.statusText}`;
      if (contentType && contentType.includes("application/json")) {
        const errorData = await res.json();
        errorMessage = errorData.message || errorMessage;
        console.error("Bid error response:", errorData);
      } else {
        const text = await res.text();
        errorMessage = text || errorMessage;
        console.error("Bid non-JSON response:", { status: res.status, text });
      }

      if (res.status === 403) {
        setAlert(
          errorMessage ||
            "You’re not authorized to bid on this item. Please check your account permissions."
        );
      } else {
        setAlert(errorMessage);
      }
      return false;
    } catch (err) {
      console.error("Bid request error:", err);
      setAlert("Failed to place bid: " + err.message);
      return false;
    }
  };

  // Handler for the “Place Bid” button
  const placeBid = async () => {
    // Log user and auction state for debugging
    console.log("User ID:", myUserId, "Role:", userRole);
    console.log("Auction:", { id: itemId, seller_id: auction.seller_id });

    // Check user role
    if (userRole === "seller") {
      setAlert("Sellers are not allowed to place bids.");
      return;
    }

    // No bidding on your own auction
    if (myUserId === Number(auction.seller_id ?? auction.sellerId)) {
      setAlert("You cannot bid on your own auction.");
      return;
    }

    // Not before auction has started
    if (now < startTime) {
      setAlert("Auction hasn't started yet.");
      return;
    }

    // Not after it has closed
    if (now > closeTime) {
      setAlert("This auction has already closed.");
      return;
    }

    // Compute new bid/reserve
    const newBid = currentBid + increment;
    const newReserve = autoBidLimit
      ? Number(autoBidLimit)
      : reservePrice + increment;

    // Send bid
    if (await placeBidController(newBid, newReserve)) {
      setCurrentBid(newBid);
      setCurrentBidOwner(myUserId);
      setAlert("Bid placed successfully");

      // Update table & refresh reserve
      if (await updateAuctionTable(newBid, newReserve)) {
        setReservePrice(newReserve);
      } else {
        // Rollback on failure
        setCurrentBid(currentBid);
        await fetchAuction();
      }

      // Brief delay then redirect
      setTimeout(() => navigate("/summary"), 1000);
    }
  };

  // Auto-bid setter
  const setAutoBid = async () => {
    const limit = Number(autoBidLimit);
    if (
      !Number.isInteger(limit) ||
      limit <= currentBid ||
      limit % increment !== 0
    ) {
      setAlert(
        `Auto-bid must be a multiple of £${increment} and > £${currentBid}`
      );
      return;
    }
    setAlert(`Auto-bid active until £${limit}`);
    if (await updateAuctionTable(currentBid, limit)) {
      setReservePrice(limit);
    } else {
      setAutoBidLimit("");
      await fetchAuction();
    }
  };

  // Get image URL
  const getImageUrl = (item) => {
    if (item.images?.length) {
      const img = item.images[0];
      return typeof img === "string" ? img : img.url || img.src;
    }
    return (
      item.imageUrl ||
      item.image ||
      "https://via.placeholder.com/300x200?text=No+Image"
    );
  };

  // Format closing display
  const isToday = closeTime.toDateString() === now.toDateString();
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const isTomorrow = closeTime.toDateString() === tomorrow.toDateString();
  const closingDisplay = isToday
    ? "Today"
    : isTomorrow
    ? "Tomorrow"
    : closeTime.toLocaleDateString();

  // Disable button if you're already top bidder OR auction not yet started OR seller
  const isDisabled =
    currentBidOwner === myUserId || now < startTime || userRole === "seller";

  return (
    <>
      <nav className="top-nav">
        <div className="logo">VEHICLE SHOP</div>
        <div className="nav-links">
          <NavLink to="/summary">Home</NavLink>
          <NavLink to="/summary/car">Car</NavLink>
          <NavLink to="/summary/bike">Bike</NavLink>
          <NavLink to="/summary/truck">Truck</NavLink>
        </div>
      </nav>

      <div className="item-detail">
        {alert && (
          <div
            className={`alert ${
              alert.includes("Failed") || alert.includes("not authorized")
                ? "error"
                : "success"
            }`}
          >
            {alert}
          </div>
        )}

        <img
          className="itemdetail-img"
          src={getImageUrl(auction)}
          alt={auction.item_name ?? auction.itemName}
        />

        <div className="detail-content">
          <h1>{auction.item_name ?? auction.itemName}</h1>
          <p>
            <strong>Description:</strong> {auction.description}
          </p>
          <p>
            <strong>Current Bid:</strong> £{currentBid}
          </p>
          <p>
            <strong>Closes:</strong> {closingDisplay}
          </p>
          <p>
            <strong>Status:</strong>{" "}
            {now < startTime
              ? "Not started"
              : now > closeTime
              ? "Closed"
              : "Open for bidding"}
          </p>

          <button
            className="place-bid-button"
            onClick={placeBid}
            disabled={isDisabled}
          >
            {userRole === "seller"
              ? "Sellers Cannot Bid"
              : currentBidOwner === myUserId
              ? "You Are the Highest Bidder"
              : now < startTime
              ? "Not Yet Open"
              : "Place Bid"}
          </button>

          <div className="auto-bid">
            <label>
              Auto-Bid Limit
              <input
                type="number"
                value={autoBidLimit}
                onChange={(e) => setAutoBidLimit(e.target.value)}
                placeholder={`${currentBid + increment}`}
              />
            </label>
            {/* <button onClick={setAutoBid}>Set Auto-Bid</button> */}
          </div>
        </div>
      </div>
    </>
  );
};

export default ItemDetail;
