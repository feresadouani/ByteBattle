import { useState, useEffect } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { FaBars, FaHistory, FaSignOutAlt, FaTachometerAlt, FaUserCircle, FaUser, FaGamepad, FaTrophy, FaCode, FaBrain, FaTicketAlt, FaInbox, FaListUl, FaRobot } from "react-icons/fa";
import { GiPathDistance } from "react-icons/gi";
import logoImg from "../assets/img/logo-optimized.webp";
import { useAuth } from "../context/AuthContext";
import { DEFAULT_AVATAR_URL, API_BASE_URL } from "../config/api";
import DashboardTextSizeControls from "./DashboardTextSizeControls";
import "./Header.css";

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFixed, setIsFixed] = useState(false);
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let rafId = null;
    const onScroll = () => {
      if (rafId != null) return;
      rafId = window.requestAnimationFrame(() => {
        const nextFixed = window.scrollY > 50;
        setIsFixed((prev) => (prev === nextFixed ? prev : nextFixed));
        rafId = null;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId != null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate("/");
  };

  const displayName = user
    ? `${user.firstname || ""} ${user.lastname || ""}`.trim() || user.email
    : "";
  const initials = displayName
    ? displayName
        .split(/\s+/)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "";

  const headerClass = `main_menu single_page_menu${isFixed ? " menu_fixed animated fadeInDown" : ""}`;

  return (
    <header className={headerClass}>
      <div className="container">
        <div className="row align-items-center">
          <div className="col-lg-12">
            <nav className="navbar navbar-expand-lg navbar-light">
              <Link className="navbar-brand" to="/">
                <img
                  src={logoImg}
                  alt="ByteBattle Logo"
                  className="header-logo"
                  fetchPriority="high"
                  decoding="async"
                />
              </Link>
              <button
                className="navbar-toggler"
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-expanded={menuOpen}
                aria-label="Toggle navigation"
                aria-controls="navbarSupportedContent"
              >
                <span className="menu_icon">
                  <FaBars aria-hidden="true" />
                </span>
              </button>

              <div
                className={`collapse navbar-collapse main-menu-item ${menuOpen ? "show" : ""}`}
                id="navbarSupportedContent"
              >
                <ul className="navbar-nav">
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/" end>
                      Home
                    </NavLink>
                  </li>
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/competitions">
                      Competitions
                    </NavLink>
                  </li>
                  <li className="nav-item dropdown">
                    <a
                      className="nav-link dropdown-toggle"
                      href="#"
                      id="navbarDropdown"
                      role="button"
                      data-toggle="dropdown"
                      aria-haspopup="true"
                      aria-expanded="false"
                    >
                      Mode
                    </a>
                    <div
                      className="dropdown-menu"
                      aria-labelledby="navbarDropdown"
                    >
                      <NavLink className="dropdown-item" to="/mode/solo">
                        <FaUser className="icon" aria-hidden="true" />
                        Solo
                      </NavLink>
                      <NavLink className="dropdown-item" to="/challenges">
                        <GiPathDistance className="icon" aria-hidden="true" />
                        Challenge Path
                      </NavLink>
                      <NavLink className="dropdown-item" to="/mode/queue">
                        <FaGamepad className="icon" aria-hidden="true" />
                        Queue
                      </NavLink>
                      <NavLink className="dropdown-item" to="/hackathons">
                        <FaCode className="icon" aria-hidden="true" />
                        Hackathons
                      </NavLink>
                      <div className="dropdown-divider" />
                      <NavLink className="dropdown-item" to="/quiz">
                        <FaBrain className="icon" aria-hidden="true" />
                        Quiz
                      </NavLink>
                    </div>
                  </li>
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/leaderboard">
                      LeaderBoard
                    </NavLink>
                  </li>
                  <li className="nav-item dropdown">
                    <a
                      className="nav-link dropdown-toggle"
                      href="#"
                      id="supportDropdown"
                      role="button"
                      data-toggle="dropdown"
                      aria-haspopup="true"
                      aria-expanded="false"
                    >
                      Support
                    </a>
                    <ul
                      className="dropdown-menu"
                      aria-labelledby="supportDropdown"
                    >
                      <li>
                        <NavLink className="dropdown-item" to="/support/new">
                          <FaTicketAlt className="icon" aria-hidden="true" />
                          Create Ticket
                        </NavLink>
                      </li>
                      <li>
                        <NavLink className="dropdown-item" to="/support/my">
                          <FaListUl className="icon" aria-hidden="true" />
                          View My Tickets
                        </NavLink>
                      </li>
                      {user?.role === "ADMIN" && (
                        <li>
                          <NavLink
                            className="dropdown-item"
                            to="/support/incoming"
                          >
                            <FaInbox className="icon" aria-hidden="true" />
                            Incoming Tickets
                          </NavLink>
                        </li>
                      )}
                    </ul>
                  </li>
                  <li className="nav-item">
                    <NavLink className="nav-link" to="/assistant">
                      Assistant
                    </NavLink>
                  </li>
                  {!user && (
                    <>
                      <li className="nav-item d-sm-none">
                        <NavLink className="nav-link" to="/login">
                          Login
                        </NavLink>
                      </li>
                      <li className="nav-item d-sm-none">
                        <NavLink className="nav-link" to="/signup">
                          Sign up
                        </NavLink>
                      </li>
                    </>
                  )}
                </ul>
              </div>
              <div className="d-flex align-items-center">
                <DashboardTextSizeControls variant="navbar" />
                {loading ? (
                  <span
                    className="btn_2 d-none d-sm-inline-block mr-2"
                    style={{ opacity: 0.6 }}
                    aria-busy="true"
                    aria-label="Loading user profile"
                  >
                    ...
                  </span>
                ) : user ? (
                  <div className="dropdown d-none d-sm-block">
                    <button
                      className="btn_1 dropdown-toggle"
                      type="button"
                      data-toggle="dropdown"
                      aria-haspopup="true"
                      aria-expanded="false"
                      aria-label={`${initials || user.email} - User menu for ${displayName || user.email}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        borderRadius: "10px",
                        padding: "10px 22px",
                        fontSize: "14px"
                      }}
                    >
                      <img
                        src={
                          user?.profilePicture
                            ? `${API_BASE_URL}${user.profilePicture}`
                            : DEFAULT_AVATAR_URL
                        }
                        alt="Profile"
                        width={32}
                        height={32}
                        loading="lazy"
                        decoding="async"
                        style={{
                          width: "32px",
                          height: "32px",
                          borderRadius: "50%",
                          objectFit: "cover",
                        }}
                        onError={(e) => {
                          if (e.target.src !== DEFAULT_AVATAR_URL)
                            e.target.src = DEFAULT_AVATAR_URL;
                        }}
                      />
                      <span>{initials || user.email}</span>
                    </button>
                    <div className="dropdown-menu dropdown-menu-right">
                      <div className="dropdown-item-text fw-bold">
                        {displayName || user.email}
                      </div>
                      <div className="dropdown-divider" />
                      <Link className="dropdown-item" to="/profile">
                        <FaUserCircle className="icon" aria-hidden="true" />
                        My Profile
                      </Link>
                      <Link className="dropdown-item" to="/history">
                        <FaHistory className="icon" aria-hidden="true" />
                        My History
                      </Link>
                      {user.role === "ADMIN" && (
                        <Link className="dropdown-item" to="/dashboard">
                          <FaTachometerAlt className="icon" aria-hidden="true" />
                          Dashboard
                        </Link>
                      )}
                      <div className="dropdown-divider" />
                      <button
                        type="button"
                        className="dropdown-item"
                        onClick={handleLogout}
                      >
                        <FaSignOutAlt className="icon" aria-hidden="true" />
                        Logout
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <Link
                      to="/signup"
                      className="btn_2 d-none d-sm-inline-block mr-2"
                      style={{ borderRadius: "10px", padding: "10px 22px", fontSize: "14px" }}
                    >
                      Sign up
                    </Link>
                    <Link
                      to="/login"
                      className="btn_1 d-none d-sm-block"
                      style={{ borderRadius: "10px", padding: "10px 22px", fontSize: "14px" }}
                    >
                      Login
                    </Link>
                  </>
                )}
              </div>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
