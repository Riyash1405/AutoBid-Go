import React, { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import "./CategoryPage.css";

export default function SummaryPage({ addToCart }) {
  const [auctions, setAuctions] = useState([]);
  const [notifs, setNotifs] = useState([]);
  const [alert, setAlert] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();
  const myUserId = localStorage.getItem("userId");

  // 1. Auth guard
  useEffect(() => {
    const token = localStorage.getItem("token");
    const role = localStorage.getItem("role");
    if (!token || role !== "BUYER") {
      console.log("Invalid token or role, redirecting to login");
      navigate("/");
    }
  }, [navigate]);

  // 2. Fetch all auctions
  useEffect(() => {
    const fetchAuctions = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(
          "http://localhost:8080/auth/auction-items/summary",
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            credentials: "include",
          }
        );
        if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
        const data = await res.json();
        console.log("Fetched auctions in SummaryPage:", data);
        setAuctions(data);
      } catch (err) {
        console.error("Fetch error:", err);
        setAlert("Failed to load auctions.");
      }
    };
    fetchAuctions();
  }, []);

  // 3. Fetch notifications
  useEffect(() => {
    if (!myUserId) {
      navigate("/login");
      return;
    }
    const fetchNotifs = async () => {
      try {
        const res = await fetch(
          `http://localhost:8080/auth/notifications?userId=${myUserId}`,
          {
            credentials: "include",
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }
        );
        if (res.ok) {
          setNotifs(await res.json());
        }
      } catch (err) {
        console.error("Error fetching notifications:", err);
      }
    };
    fetchNotifs();
    const intervalId = setInterval(fetchNotifs, 30000);
    return () => clearInterval(intervalId);
  }, [myUserId, navigate]);

  // 4. Mark notification as read (not shown here, but kept for future use)
  const markRead = async (id) => {
    try {
      const res = await fetch(
        `http://localhost:8080/auth/notifications/${id}/read`,
        {
          method: "POST",
          credentials: "include",
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        }
      );
      if (res.ok) setNotifs((n) => n.filter((x) => x.id !== id));
    } catch (err) {
      console.error("Error marking notification read:", err);
    }
  };

  // 5. Subscribe for start notifications
  const notifyMe = async (auctionId) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setAlert("Please log in to subscribe.");
        return;
      }
      await fetch(
        `http://localhost:8080/auth/auction-items/${myUserId}/${auctionId}/notify`,
        {
          method: "POST",
          credentials: "include",
          headers: { Authorization: `Bearer ${token}` },
        }
      );
      setAlert("Notification set");
    } catch (err) {
      console.error("Error subscribing to notification:", err);
      setAlert("Notification set");
    }
  };

  // 6. Helper to pick an image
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

  // 7. Partition upcoming vs running
  const now = new Date();
  const upcoming = auctions.filter(
    (a) => a.startTime && new Date(a.startTime) > now
  );
  const running = auctions.filter(
    (a) =>
      new Date(a.closingTime) > now &&
      (!a.startTime || new Date(a.startTime) <= now)
  );

  // 8. Apply search filter
  const filteredUpcoming = upcoming.filter((a) =>
    a.itemName.toLowerCase().includes(searchTerm.toLowerCase())
  );
  const filteredRunning = running.filter((a) =>
    a.itemName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 9. Group by category
  const groupByCategory = (list) =>
    list.reduce((acc, i) => {
      const cat = i.category || "Uncategorized";
      (acc[cat] = acc[cat] || []).push(i);
      return acc;
    }, {});

  const byCategoryUpcoming = groupByCategory(filteredUpcoming);
  const byCategoryRunning = groupByCategory(filteredRunning);

  return (
    <div>
      <nav className="top-nav">
        <div className="logo">VEHICLE SHOP</div>
        <div className="nav-links">
          <NavLink to="/summary">Home</NavLink>
          <NavLink to="/summary/car">Car</NavLink>
          <NavLink to="/summary/bike">Bike</NavLink>
          <NavLink to="/summary/truck">Truck</NavLink>

          {/* Search */}
          <input
            type="text"
            placeholder="Search items..."
            className="search-bar"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <NavLink to={`/NotificationsPage/${myUserId}`}>
            Notifications{" "}
            {notifs.length > 0 && (
              <span className="notif-badge">{notifs.length}</span>
            )}
          </NavLink>
          <NavLink to="/profile">Profile</NavLink>
          {/* <NavLink to="/cart">Cart</NavLink> */}
        </div>
      </nav>

      {/* Alerts */}
      {alert && (
        <div
          className={`alert ${alert.includes("Failed") ? "error" : "success"}`}
        >
          {alert}
        </div>
      )}

      {/* //Upcoming Auctions
      <h4 className="title-auction">
        Upcoming Auctions {searchTerm && `matching “${searchTerm}”`}
      </h4>
      {filteredUpcoming.length === 0 ? (
        <p>No upcoming auctions{searchTerm ? ` match “${searchTerm}”` : "."}</p>
      ) : (
        Object.entries(byCategoryUpcoming).map(([cat, items]) => (
          <section key={cat}>
            <div className="item-list">
              {items.map((item) => (
                <div className="card" key={item.auction_id ?? item.auctionId}>
                  <img
                    className="card-img"
                    src={getImageUrl(item)}
                    alt={item.itemName}
                  />
                  <div className="card-body">
                    <h2>{item.itemName}</h2>
                    <p className="card-desc">{item.description}</p>
                    <div className="card-info">
                      <span>Starting Price: £{item.currentBid}</span>
                      <span>Category: {item.category}</span>
                    </div>
                    <div className="card-footer">
                      <span>
                        Starts: {new Date(item.startTime).toLocaleString()}
                      </span>
                      <button
                        className="notify-me"
                        onClick={() => notifyMe(item.auction_id)}
                      >
                        NOTIFY ME
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )} */}

      {/* Running Auctions */}
      <h4 className="title-auction">
        All Running Auctions {searchTerm && `matching “${searchTerm}”`}
      </h4>
      {filteredRunning.length === 0 ? (
        <p>No running auctions{searchTerm ? ` match “${searchTerm}”` : "."}</p>
      ) : (
        Object.entries(byCategoryRunning).map(([cat, items]) => (
          <section key={cat}>
            <div className="item-list">
              {items.map((item) => (
                <div className="card" key={item.id}>
                  <img
                    className="card-img"
                    src={getImageUrl(item)}
                    alt={item.item_name}
                  />
                  <div className="card-body">
                    <h2>{item.itemName}</h2>
                    <p className="card-desc">{item.description}</p>
                    <div className="card-info">
                    <span>
                        Current Bid: £
                        {item.currentBid !== undefined ? item.currentBid : item.startingPrice}
                      </span>
                      <span>Category: {item.category}</span>
                    </div>
                    <div className="card-footer">
                    <span>
                        Closing: {new Date(item.closingTime).toLocaleString()}
                      </span>
                      <div>
                        <button
                          className="view-deal"
                          onClick={() =>
                            navigate(
                              `/${item.auctionId}`
                            )
                          }
                        >
                          VIEW DEAL
                        </button>
                        <button
                          className="qa-button"
                          onClick={() =>
                            navigate(`/questions/${item.auctionId}`)
                          }
                        >
                          Q&A
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
      {/* Upcoming Auctions */}
      <h4 className="title-auction">
        Upcoming Auctions {searchTerm && `matching “${searchTerm}”`}
      </h4>
      {filteredUpcoming.length === 0 ? (
        <p>No upcoming auctions{searchTerm ? ` match “${searchTerm}”` : "."}</p>
      ) : (
        Object.entries(byCategoryUpcoming).map(([cat, items]) => (
          <section key={cat}>
            <div className="item-list">
              {items.map((item) => (
                <div className="card" key={item.auction_id ?? item.auctionId}>
                  <img
                    className="card-img"
                    src={getImageUrl(item)}
                    alt={item.itemName}
                  />
                  <div className="card-body">
                    <h2>{item.itemName}</h2>
                    <p className="card-desc">{item.description}</p>
                    <div className="card-info">
                      <span>Starting Price: £{item.currentBid}</span>
                      <span>Category: {item.category}</span>
                    </div>
                    <div className="card-footer">
                      <span>
                        Starts: {new Date(item.startTime).toLocaleString()}
                      </span>
                      <button
                        className="notify-me"
                        onClick={() => notifyMe(item.auction_id)}
                      >
                        NOTIFY ME
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
