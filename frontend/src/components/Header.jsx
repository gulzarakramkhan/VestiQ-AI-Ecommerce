import { Link, useNavigate, useLocation } from "react-router-dom";
import {
  FaSearch,
  FaUserCircle,
  FaUserShield,
  FaShoppingCart,
  FaBoxOpen,
  FaTimes,
  FaBars,
  FaChevronDown,
  FaHeart,
  FaSignOutAlt,
  FaUser,
} from "react-icons/fa";
import "./Header.css";
import { useUser } from "../context/UserContext";
import { useState, useEffect, useRef } from "react";
import api from "../utils/api";

function Header() {
  const { user, logout } = useUser();
  const navigate = useNavigate();
  const location = useLocation();
  const [userQuery, setUserQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const profileRef = useRef(null);

  // ======================================
  // CART COUNT BADGE
  // ======================================
  //
  // Loads the count on login/navigation and
  // refreshes it when "cart-updated" fires
  // (add / update / remove from any page).
  // ======================================

  useEffect(() => {
    if (!user) return;

    let stale = false;

    function loadCartCount() {
      api
        .get("/products/cart")
        .then((response) => {
          if (stale) return;

          const res = response.data;

          if (res.success && Array.isArray(res.data)) {
            const count = res.data.reduce(
              (total, item) => total + Number(item.quantity || 1),
              0
            );
            setCartCount(count);
          } else {
            setCartCount(0);
          }
        })
        .catch(() => {
          // Not logged in or cart unavailable — hide badge
          if (!stale) setCartCount(0);
        });
    }

    loadCartCount();
    window.addEventListener("cart-updated", loadCartCount);

    return () => {
      stale = true;
      window.removeEventListener("cart-updated", loadCartCount);
    };
  }, [user, location.pathname]);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [menuOpen]);

  // Close profile dropdown on outside click
  useEffect(() => {
    function handleClickOutside(e) {
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  async function handleLogout() {
    try {
      const isSuccess = await logout();
      if (isSuccess) {
        setProfileOpen(false);
        setMenuOpen(false);
        navigate("/login", { replace: true });
      }
    } catch (error) {
      console.log("Header Logout Error:", error);
    }
  }

  function handleSearch() {
    if (!userQuery.trim()) return;
    navigate(`/products?search=${encodeURIComponent(userQuery.trim())}`);
    setUserQuery("");
  }

  return (
    <header className={`site-header ${scrolled ? "scrolled" : ""}`}>
      <div className="header-inner">
        {/* LEFT */}
        <div className="header-left">
          <h1
            className="header-logo"
            onClick={() => { navigate("/"); setMenuOpen(false); }}
          >
            <span className="logo-accent">V</span>estiQ
          </h1>

          <nav className="desktop-nav">
            <ul>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/products">Products</Link></li>
              <li><Link to="/about">About US</Link></li>
              <li><Link to="/contact">Contact US</Link></li>
            </ul>
          </nav>
        </div>

        {/* RIGHT */}
        <div className="header-right">
          <div className={`search-bar ${searchFocused ? "focused" : ""}`}>
            <FaSearch className="search-icon" />
            <input
              type="text"
              placeholder="Search elite collections..."
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <button className="search-submit" onClick={handleSearch}>Search</button>
          </div>

          {/* CART ICON — always visible when logged in */}
          {user && (
            <button className="cart-icon-btn" onClick={() => navigate("/cart")}>
              <FaShoppingCart />
              {cartCount > 0 && (
                <span className="cart-badge" key={cartCount}>
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </button>
          )}

          {/* LOGIN BUTTON */}
          {!user ? (
            <button className="btn-primary login-btn" onClick={() => navigate("/login")}>
              Login
            </button>
          ) : (
            /* PROFILE DROPDOWN */
            <div className="profile-dropdown-wrapper" ref={profileRef}>
              <button
                className={`profile-trigger ${profileOpen ? "active" : ""}`}
                onClick={() => setProfileOpen(!profileOpen)}
              >
                {user.profilePic ? (
                  <img src={user.profilePic} alt="Profile" className="trigger-avatar" />
                ) : (
                  <div className="trigger-avatar-placeholder">
                    <FaUserCircle />
                  </div>
                )}
                <span className="trigger-name">{user.name || "Account"}</span>
                <FaChevronDown className={`trigger-arrow ${profileOpen ? "rotated" : ""}`} />
              </button>

              {profileOpen && (
                <div className="profile-dropdown">
                  {/* User Info Header */}
                  <div className="dropdown-user-info">
                    {user.profilePic ? (
                      <img src={user.profilePic} alt="Profile" className="dropdown-avatar" />
                    ) : (
                      <div className="dropdown-avatar-placeholder">
                        <FaUserCircle />
                      </div>
                    )}
                    <div className="dropdown-user-text">
                      <span className="dropdown-user-name">{user.name || "User"}</span>
                      <span className="dropdown-user-email">{user.email || ""}</span>
                    </div>
                  </div>

                  <div className="dropdown-divider" />

                  {/* Menu Items */}
                  {user.role === "admin" ? (
                    <button className="dropdown-item" onClick={() => { navigate("/admin"); setProfileOpen(false); }}>
                      <FaUserShield />
                      <span>Admin Panel</span>
                    </button>
                  ) : (
                    <>
                      <button className="dropdown-item" onClick={() => { navigate("/profile"); setProfileOpen(false); }}>
                        <FaUser />
                        <span>My Profile</span>
                      </button>
                      <button className="dropdown-item" onClick={() => { navigate("/cart"); setProfileOpen(false); }}>
                        <FaShoppingCart />
                        <span>My Cart</span>
                      </button>
                      <button className="dropdown-item" onClick={() => { navigate("/orders"); setProfileOpen(false); }}>
                        <FaBoxOpen />
                        <span>My Orders</span>
                      </button>
                      <button className="dropdown-item" onClick={() => { navigate("/wishlist"); setProfileOpen(false); }}>
                        <FaHeart />
                        <span>Wishlist</span>
                      </button>
                    </>
                  )}

                  <div className="dropdown-divider" />

                  <button className="dropdown-item dropdown-logout" onClick={handleLogout}>
                    <FaSignOutAlt />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* HAMBURGER */}
          <button
            className={`hamburger ${menuOpen ? "active" : ""}`}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <FaTimes /> : <FaBars />}
          </button>
        </div>
      </div>

      {/* MOBILE DRAWER */}
      <div className={`mobile-drawer ${menuOpen ? "open" : ""}`}>
        <div className="drawer-overlay" onClick={() => setMenuOpen(false)} />
        <div className="drawer-content">
          <div className="drawer-header">
            <span className="drawer-logo">
              <span className="logo-accent">V</span>estiQ
            </span>
            <button className="drawer-close" onClick={() => setMenuOpen(false)}>
              <FaTimes />
            </button>
          </div>

          <nav className="drawer-nav">
            <Link to="/" onClick={() => setMenuOpen(false)}>Home</Link>
            <Link to="/products" onClick={() => setMenuOpen(false)}>Products</Link>
            <Link to="/about" onClick={() => setMenuOpen(false)}>About US</Link>
            <Link to="/contact" onClick={() => setMenuOpen(false)}>Contact US</Link>
          </nav>

          <div className="drawer-divider" />

          <div className="drawer-search">
            <FaSearch />
            <input
              type="text"
              placeholder="Search..."
              value={userQuery}
              onChange={(e) => setUserQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
          </div>

          <div className="drawer-actions">
            {user ? (
              <>
                {/* User info in drawer */}
                <div className="drawer-user-info">
                  {user.profilePic ? (
                    <img src={user.profilePic} alt="Profile" className="drawer-avatar" />
                  ) : (
                    <div className="drawer-avatar-placeholder">
                      <FaUserCircle />
                    </div>
                  )}
                  <div>
                    <div className="drawer-user-name">{user.name || "User"}</div>
                    <div className="drawer-user-email">{user.email || ""}</div>
                  </div>
                </div>

                {user.role !== "admin" && (
                  <button onClick={() => { navigate("/profile"); setMenuOpen(false); }}>
                    <FaUser /> Profile
                  </button>
                )}
                {user.role === "admin" && (
                  <button onClick={() => { navigate("/admin"); setMenuOpen(false); }}>
                    <FaUserShield /> Admin Panel
                  </button>
                )}
                <button onClick={() => { navigate("/cart"); setMenuOpen(false); }}>
                  <FaShoppingCart /> Cart
                  {cartCount > 0 && (
                    <span className="drawer-cart-badge" key={cartCount}>
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </button>
                {user.role !== "admin" && (
                  <button onClick={() => { navigate("/orders"); setMenuOpen(false); }}>
                    <FaBoxOpen /> My Orders
                  </button>
                )}
                <button className="drawer-logout" onClick={handleLogout}>
                  <FaSignOutAlt /> Logout
                </button>
              </>
            ) : (
              <button className="drawer-login" onClick={() => { navigate("/login"); setMenuOpen(false); }}>
                Login / Sign Up
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

export default Header;
