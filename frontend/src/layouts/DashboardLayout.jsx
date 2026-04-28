import { useEffect, useState, useRef } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { io } from "socket.io-client";
import { useAuth } from "../context/AuthContext";
import DashboardFooter from "../components/DashboardFooter";
import { API_BASE_URL } from "../config/api";
import {
  applyDashboardQuickSearch,
  clearDashboardQuickSearch,
  scrollToFirstDashboardSearchHit,
} from "../utils/dashboardQuickSearch";
import {
  initDashboardFontStepFromStorage,
  clearDashboardFontStepAttribute,
} from "../utils/dashboardFontScale";
import DashboardTextSizeControls from "../components/DashboardTextSizeControls";
import "./Dashboard.css";
import "./DashboardSidebarResponsive.css";

const BACKOFFICE = "/backoffice";
const SUPPORT_LAST_SEEN_KEY = "dashboard_support_last_seen_at";
const SUPPORT_ACK_IDS_KEY = "dashboard_support_ack_ticket_ids";
const DASHBOARD_THEME_KEY = "dashboard_theme";

function readAckTicketIds() {
  try {
    const raw = localStorage.getItem(SUPPORT_ACK_IDS_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function writeAckTicketIds(set) {
  try {
    localStorage.setItem(SUPPORT_ACK_IDS_KEY, JSON.stringify([...set]));
  } catch {
    // ignore
  }
}

export default function DashboardLayout() {
  const [scriptsLoaded, setScriptsLoaded] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const isMobileViewport = () =>
    typeof window !== "undefined" && window.innerWidth < 992;

  const [isFullscreen, setIsFullscreen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading, logout } = useAuth();
  const lastIsMobileRef = useRef(null);
  const [quickSearch, setQuickSearch] = useState("");
  const quickSearchDebounceRef = useRef(null);

  const [supportUnreadCount, setSupportUnreadCount] = useState(0);
  const [supportNotifications, setSupportNotifications] = useState([]);
  const supportCountedIdsRef = useRef(new Set());
  const [supportNotifMenuOpen, setSupportNotifMenuOpen] = useState(false);
  const supportNotifWrapRef = useRef(null);
  const [themeMode, setThemeMode] = useState("light");

  useEffect(() => {
    const root = document.documentElement;
    const savedTheme = localStorage.getItem(DASHBOARD_THEME_KEY);
    const initialTheme = savedTheme === "dark" ? "dark" : "light";
    root.setAttribute("data-bs-theme", initialTheme);
    setThemeMode(initialTheme);
  }, []);

  const handleThemeChange = (nextTheme) => {
    const theme = nextTheme === "dark" ? "dark" : "light";
    document.documentElement.setAttribute("data-bs-theme", theme);
    localStorage.setItem(DASHBOARD_THEME_KEY, theme);
    setThemeMode(theme);
  };

  useEffect(() => {
    return () => {
      if (quickSearchDebounceRef.current) {
        clearTimeout(quickSearchDebounceRef.current);
      }
      clearDashboardQuickSearch();
    };
  }, []);

  useEffect(() => {
    if (quickSearchDebounceRef.current) {
      clearTimeout(quickSearchDebounceRef.current);
    }
    quickSearchDebounceRef.current = setTimeout(() => {
      applyDashboardQuickSearch(quickSearch);
      quickSearchDebounceRef.current = null;
    }, 220);
    return () => {
      if (quickSearchDebounceRef.current) {
        clearTimeout(quickSearchDebounceRef.current);
      }
    };
  }, [quickSearch, location.pathname]);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login", { replace: true });
    } else if (!loading && user && user.role !== "ADMIN") {
      navigate("/", { replace: true });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    if (loading || !user || user.role !== "ADMIN") return;
    let cancelled = false;
    (async () => {
      try {
        const lastSeenRaw = localStorage.getItem(SUPPORT_LAST_SEEN_KEY);
        const lastSeen = lastSeenRaw ? new Date(lastSeenRaw).getTime() : 0;
        const ackSet = readAckTicketIds();
        const { data } = await axios.get(`${API_BASE_URL}/support/tickets/incoming`, {
          withCredentials: true,
        });
        if (cancelled) return;
        const tickets = Array.isArray(data) ? data : [];
        const ids = new Set();
        let n = 0;
        for (const t of tickets) {
          const tid = String(t._id);
          if (ackSet.has(tid)) continue;
          const created = new Date(t.createdAt || t.updatedAt || 0).getTime();
          if (created > lastSeen) {
            ids.add(tid);
            n += 1;
          }
        }
        supportCountedIdsRef.current = ids;
        setSupportUnreadCount(n);
        const items = tickets
          .filter((t) => {
            const tid = String(t._id);
            if (ackSet.has(tid)) return false;
            return new Date(t.createdAt || t.updatedAt || 0).getTime() > lastSeen;
          })
          .slice(0, 10)
          .map((t) => ({
            id: String(t._id),
            subject: String(t.subject || "Ticket"),
            from: String(t.createdByName || t.contactEmail || "User"),
          }));
        setSupportNotifications(items);
      } catch {
        if (!cancelled) {
          supportCountedIdsRef.current = new Set();
          setSupportUnreadCount(0);
          setSupportNotifications([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  useEffect(() => {
    if (loading || !user || user.role !== "ADMIN") return;
    let socket;
    try {
      socket = io(`${API_BASE_URL}/support`, {
        withCredentials: true,
        transports: ["websocket"],
      });
      socket.on("connect", () => {
        socket.emit("support:join_incoming");
      });
      socket.on("support:new_ticket", (payload) => {
        const id = String(payload?._id || "");
        if (!id) return;
        if (readAckTicketIds().has(id)) return;
        if (supportCountedIdsRef.current.has(id)) return;
        supportCountedIdsRef.current.add(id);
        setSupportUnreadCount((c) => c + 1);
        setSupportNotifications((prev) => {
          const item = {
            id,
            subject: String(payload?.subject || "New ticket"),
            from: String(payload?.createdByName || payload?.contactEmail || "User"),
          };
          const next = [item, ...prev.filter((x) => x.id !== id)];
          return next.slice(0, 10);
        });
      });
    } catch {
      return undefined;
    }
    return () => {
      try {
        socket?.emit("support:leave_incoming");
        socket?.disconnect();
      } catch {
        // ignore
      }
    };
  }, [loading, user]);

  useEffect(() => {
    if (loading || !user || user.role !== "ADMIN") return;
    if (location.pathname !== "/dashboard/support") return;
    localStorage.setItem(SUPPORT_LAST_SEEN_KEY, new Date().toISOString());
    try {
      localStorage.removeItem(SUPPORT_ACK_IDS_KEY);
    } catch {
      // ignore
    }
    supportCountedIdsRef.current = new Set();
    setSupportUnreadCount(0);
    setSupportNotifications([]);
  }, [loading, user, location.pathname]);

  useEffect(() => {
    setSupportNotifMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!supportNotifMenuOpen) return;
    const onDocMouseDown = (e) => {
      const el = supportNotifWrapRef.current;
      if (!el || el.contains(e.target)) return;
      setSupportNotifMenuOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSupportNotifMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [supportNotifMenuOpen]);

  const markSupportNotificationsRead = () => {
    localStorage.setItem(SUPPORT_LAST_SEEN_KEY, new Date().toISOString());
    try {
      localStorage.removeItem(SUPPORT_ACK_IDS_KEY);
    } catch {
      // ignore
    }
    supportCountedIdsRef.current = new Set();
    setSupportUnreadCount(0);
    setSupportNotifications([]);
    setSupportNotifMenuOpen(false);
  };

  const dismissSupportNotification = (ticketId) => {
    const sid = String(ticketId || "");
    if (!sid || !supportCountedIdsRef.current.has(sid)) return;
    supportCountedIdsRef.current.delete(sid);
    const ack = readAckTicketIds();
    ack.add(sid);
    writeAckTicketIds(ack);
    setSupportNotifications((prev) => prev.filter((x) => x.id !== sid));
    setSupportUnreadCount((c) => Math.max(0, c - 1));
    setSupportNotifMenuOpen(false);
  };

  if (loading || !user || user.role !== "ADMIN") {
    return null;
  }

  const handleLogout = async () => {
    await logout();
    navigate("/login");
  };

  const handleFullscreenToggle = async () => {
    try {
      if (!document.fullscreenElement) {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
        setIsFullscreen(true);
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch {
      // Fail silently; fullscreen is a nice-to-have
    }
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
    : "DD";

  // Isolation : marquer le document pour le mode dashboard
  useEffect(() => {
    document.documentElement.setAttribute("data-dashboard", "true");
    initDashboardFontStepFromStorage();
    return () => {
      document.documentElement.removeAttribute("data-dashboard");
      clearDashboardFontStepAttribute();
    };
  }, []);

  // Initial sidebar state: open on desktop, closed on small screens
  useEffect(() => {
    if (typeof window === "undefined") return;
    const isSmall = window.innerWidth < 992;
    setSidebarOpen(!isSmall);
    lastIsMobileRef.current = isSmall;
  }, []);

  // Keep sidebar behavior stable: update only when crossing breakpoint
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onResize = () => {
      const isMobile = window.innerWidth < 992;
      const wasMobile = lastIsMobileRef.current;
      if (wasMobile === null) {
        lastIsMobileRef.current = isMobile;
        return;
      }

      if (wasMobile && !isMobile) {
        // Mobile -> desktop: show sidebar by default
        setSidebarOpen(true);
      } else if (!wasMobile && isMobile) {
        // Desktop -> mobile: close sidebar by default
        setSidebarOpen(false);
      }

      lastIsMobileRef.current = isMobile;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // On mobile, close sidebar after route change to avoid stuck overlay
  useEffect(() => {
    if (!isMobileViewport()) return;
    setSidebarOpen(false);
  }, [location.pathname]);

  // ESC closes sidebar on mobile
  useEffect(() => {
    if (!sidebarOpen || !isMobileViewport()) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") setSidebarOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sidebarOpen]);

  // Load config + backoffice CSS in parallel
  useEffect(() => {
    const configScript = document.createElement("script");
    configScript.src = `${BACKOFFICE}/js/config.js`;
    configScript.onload = () => setScriptsLoaded(true);
    document.head.appendChild(configScript);
    return () => configScript.remove();
  }, []);

  useEffect(() => {
    if (!scriptsLoaded) return;
    const links = [];
    let pending = 3;
    const onLoad = () => {
      pending--;
      if (pending <= 0) setAssetsReady(true);
    };
    ["vendors.min.css", "app.min.css", "dashboard-fonts.css"].forEach((file) => {
      const link = document.createElement("link");
      link.href = `${BACKOFFICE}/css/${file}`;
      link.rel = "stylesheet";
      link.onload = onLoad;
      link.onerror = onLoad;
      document.head.appendChild(link);
      links.push(link);
    });
    return () => links.forEach((l) => l.remove());
  }, [scriptsLoaded]);

  const coreScriptsLoadedRef = useRef(false);
  const projectsScriptLoadedRef = useRef(false);

  // Load core scripts once only (avoids "Identifier already declared")
  useEffect(() => {
    if (!scriptsLoaded || coreScriptsLoadedRef.current) return;
    coreScriptsLoadedRef.current = true;
    const scripts = [
      `${BACKOFFICE}/js/vendors.min.js`,
      `${BACKOFFICE}/js/app.js`,
      `${BACKOFFICE}/plugins/apexcharts/apexcharts.min.js`,
      `${BACKOFFICE}/js/pages/custom-table.js`,
      `${BACKOFFICE}/js/spa-init.js`,
    ];
    let i = 0;
    function loadNext() {
      if (i >= scripts.length) return;
      const s = document.createElement("script");
      s.src = scripts[i];
      s.onload = () => {
        i++;
        loadNext();
      };
      document.body.appendChild(s);
    }
    loadNext();
  }, [scriptsLoaded]);

  // Disable legacy template preloader if injected by backoffice scripts.
  useEffect(() => {
    if (!scriptsLoaded) return;
    const removeLegacyPreloader = () => {
      document.getElementById("preloader")?.remove();
      document.getElementById("status")?.remove();
    };
    removeLegacyPreloader();
    const timer = window.setInterval(removeLegacyPreloader, 250);
    return () => window.clearInterval(timer);
  }, [scriptsLoaded]);

  // Load dashboard-projects.js only on Projects page (once)
  useEffect(() => {
    const isProjectsPage =
      location.pathname === "/dashboard" ||
      location.pathname.includes("projects");
    if (!isProjectsPage || !scriptsLoaded || projectsScriptLoadedRef.current)
      return;
    projectsScriptLoadedRef.current = true;
    const s = document.createElement("script");
    s.src = `${BACKOFFICE}/js/pages/dashboard-projects.js`;
    document.body.appendChild(s);
  }, [scriptsLoaded, location.pathname]);

  if (!assetsReady) {
    return null;
  }

  return (
    <div className={`wrapper ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}>
      {/* Accessibility: skip link for keyboard users */}
      <a href="#dashboard-main" className="visually-hidden-focusable">
        Skip to main content
      </a>
      {/* Topbar */}
      <header className="app-topbar" role="banner">
        <div className="container-fluid topbar-menu d-flex justify-content-between align-items-center flex-wrap">
          <div className="d-flex align-items-center gap-2 dashboard-topbar-start">
            <div className="logo-topbar">
              <Link to="/" className="logo-light">
                <span className="logo-lg">
                  <img
                    src={`${BACKOFFICE}/images/logo.png`}
                    alt="logo"
                    onError={(e) => {
                      e.target.src = "/src/assets/img/logo.png";
                    }}
                  />
                </span>
                <span className="logo-sm">
                  <img
                    src={`${BACKOFFICE}/images/logo-sm.png`}
                    alt="small logo"
                    onError={(e) => {
                      e.target.src = "/src/assets/img/logo.png";
                    }}
                  />
                </span>
              </Link>
              <Link to="/" className="logo-dark">
                <span className="logo-lg">
                  <img
                    src={`${BACKOFFICE}/images/logo-black.png`}
                    alt="dark logo"
                    onError={(e) => {
                      e.target.src = "/src/assets/img/logo.png";
                    }}
                  />
                </span>
                <span className="logo-sm">
                  <img
                    src={`${BACKOFFICE}/images/logo-sm.png`}
                    alt="small logo"
                    onError={(e) => {
                      e.target.src = "/src/assets/img/logo.png";
                    }}
                  />
                </span>
              </Link>
            </div>

            <button
              className="dashboard-sidenav-toggle btn btn-primary btn-icon"
              type="button"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setSidebarOpen((open) => !open);
              }}
              aria-label="Toggle sidebar"
              aria-expanded={sidebarOpen}
              aria-controls="dashboard-sidenav"
            >
              <i className="ti ti-menu-4" />
            </button>

            <div
              id="search-box-rounded"
              className="app-search d-none d-lg-flex"
              role="search"
            >
              <input
                type="search"
                className="form-control rounded-pill topbar-search"
                name="search"
                placeholder="Quick Search…"
                value={quickSearch}
                onChange={(e) => setQuickSearch(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    scrollToFirstDashboardSearchHit();
                  }
                  if (e.key === "Escape") {
                    setQuickSearch("");
                  }
                }}
                aria-label="Search the menu and page content"
                autoComplete="off"
              />
              <i className="ti ti-search app-search-icon text-muted" aria-hidden />
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <div
              id="dashboard-text-size"
              className="topbar-item d-flex align-items-center"
            >
              <DashboardTextSizeControls variant="topbar" />
            </div>
            <div id="theme-dropdown" className="topbar-item d-none d-sm-flex">
              <div className="dropdown">
                <button
                  className="topbar-link"
                  data-bs-toggle="dropdown"
                  type="button"
                  aria-haspopup="false"
                  aria-expanded="false"
                >
                  <i
                    className={`topbar-link-icon ${themeMode === "dark" ? "ti ti-moon" : "ti ti-sun"}`}
                  />
                </button>
                <div className="dropdown-menu dropdown-menu-end">
                  <label className="dropdown-item cursor-pointer">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="data-bs-theme"
                      value="light"
                      checked={themeMode === "light"}
                      onChange={() => handleThemeChange("light")}
                    />
                    <i className="ti ti-sun align-middle me-1 fs-16" />
                    <span className="align-middle">Light</span>
                  </label>
                  <label className="dropdown-item cursor-pointer">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="data-bs-theme"
                      value="dark"
                      checked={themeMode === "dark"}
                      onChange={() => handleThemeChange("dark")}
                    />
                    <i className="ti ti-moon align-middle me-1 fs-16" />
                    <span className="align-middle">Dark</span>
                  </label>
                </div>
              </div>
            </div>

            <div
              id="notification-dropdown-people"
              className="topbar-item"
              ref={supportNotifWrapRef}
            >
              <div className="dropdown">
                <button
                  className="topbar-link drop-arrow-none position-relative"
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={supportNotifMenuOpen}
                  aria-label={
                    supportUnreadCount > 0
                      ? `Notifications, ${supportUnreadCount} new support ticket${
                          supportUnreadCount === 1 ? "" : "s"
                        }`
                      : "Notifications"
                  }
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setSupportNotifMenuOpen((o) => !o);
                  }}
                >
                  <i className="ti ti-bell topbar-link-icon" aria-hidden />
                  <span
                    className={`badge text-bg-danger badge-circle topbar-badge ${
                      supportUnreadCount === 0 ? "d-none" : ""
                    }`}
                    aria-hidden
                  >
                    {supportUnreadCount > 99 ? "99+" : supportUnreadCount}
                  </span>
                </button>
                <div
                  className={`dropdown-menu dropdown-menu-end p-0 dropdown-menu-lg ${
                    supportNotifMenuOpen ? "show" : ""
                  }`}
                >
                  <div className="px-3 py-2 border-bottom d-flex align-items-center justify-content-between gap-2">
                    <h6 className="m-0 fs-md fw-semibold">Notifications</h6>
                    {supportUnreadCount > 0 ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-link p-0 text-decoration-none"
                        onClick={markSupportNotificationsRead}
                      >
                        Mark all read
                      </button>
                    ) : null}
                  </div>
                  {supportUnreadCount === 0 ? (
                    <div className="dropdown-item py-3 text-muted small">
                      No new support tickets
                    </div>
                  ) : (
                    <>
                      <div className="px-3 py-2 small text-muted border-bottom">
                        {supportUnreadCount} new support ticket
                        {supportUnreadCount === 1 ? "" : "s"}
                      </div>
                      {supportNotifications.map((n) => (
                        <Link
                          key={n.id}
                          to={`/dashboard/support/${n.id}`}
                          className="dropdown-item py-2"
                          onClick={() => dismissSupportNotification(n.id)}
                        >
                          <div className="fw-semibold text-truncate">{n.subject}</div>
                          <div className="small text-muted">From {n.from}</div>
                        </Link>
                      ))}
                      <Link
                        to="/dashboard/support"
                        className="dropdown-item py-2 border-top text-center fw-semibold"
                        onClick={markSupportNotificationsRead}
                      >
                        View all tickets
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>

            <div
              id="fullscreen-toggler"
              className="topbar-item d-none d-md-flex"
            >
              <button
                className="topbar-link"
                type="button"
                onClick={handleFullscreenToggle}
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                aria-pressed={isFullscreen}
              >
                <i className="ti ti-maximize topbar-link-icon" />
              </button>
            </div>
            <div id="language-selector-rounded" className="topbar-item">
              <div className="dropdown">
                <button
                  className="topbar-link fw-bold"
                  data-bs-toggle="dropdown"
                  type="button"
                  aria-haspopup="false"
                  aria-expanded="false"
                >
                  <img
                    src={`${BACKOFFICE}/images/flags/us.svg`}
                    alt="EN"
                    className="rounded-circle me-2"
                    height="18"
                  />
                  <span>EN</span>
                </button>
                <div className="dropdown-menu dropdown-menu-end">
                  <a href="#!" className="dropdown-item">
                    <img
                      src={`${BACKOFFICE}/images/flags/us.svg`}
                      alt="EN"
                      className="me-1 rounded-circle"
                      height="18"
                    />
                    <span className="align-middle">English</span>
                  </a>
                  <a href="#!" className="dropdown-item">
                    <img
                      src={`${BACKOFFICE}/images/flags/fr.svg`}
                      alt="FR"
                      className="me-1 rounded-circle"
                      height="18"
                    />
                    <span className="align-middle">French</span>
                  </a>
                </div>
              </div>
            </div>

            <div className="topbar-item nav-user">
              <div className="dropdown">
                <a
                  className="topbar-link dropdown-toggle drop-arrow-none px-2"
                  data-bs-toggle="dropdown"
                  href="#!"
                  aria-haspopup="false"
                  aria-expanded="false"
                >
                  <span className="avatar-sm">
                    <span className="avatar-title bg-primary-subtle text-primary rounded-circle fs-14 fw-bold">
                      {initials}
                    </span>
                  </span>
                  <div className="d-none d-lg-flex align-items-center gap-1">
                    <span>
                      <h5 className="my-0 lh-1 pro-username">
                        {displayName || user?.email || "User"}
                      </h5>
                      <span className="fs-xs lh-1">
                        {user?.role === "ADMIN" ? "Admin" : "User"}
                      </span>
                    </span>
                    <i className="ti ti-chevron-down align-middle" />
                  </div>
                </a>
                <div className="dropdown-menu dropdown-menu-end">
                  <div className="dropdown-header noti-title">
                    <h6 className="text-overflow m-0">Welcome back 👋!</h6>
                  </div>
                  <Link to="/dashboard" className="dropdown-item">
                    <i className="ti ti-dashboard me-1 fs-lg align-middle" />
                    <span className="align-middle">Dashboard</span>
                  </Link>
                  <Link to="/profile" className="dropdown-item">
                    <i className="ti ti-user me-1 fs-lg align-middle" />
                    <span className="align-middle">My Profile</span>
                  </Link>
                  <Link to="/" className="dropdown-item">
                    <i className="ti ti-home me-1 fs-lg align-middle" />
                    <span className="align-middle">Back to Site</span>
                  </Link>
                  <div className="dropdown-divider" />
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="dropdown-item fw-semibold w-100 border-0 bg-transparent text-start"
                  >
                    <i className="ti ti-logout me-1 fs-lg align-middle" />
                    <span className="align-middle">Log Out</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      {sidebarOpen && (
        <button
          type="button"
          className="dashboard-sidebar-backdrop d-lg-none"
          aria-label="Close sidebar overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <nav
        className="sidenav-menu"
        role="navigation"
        aria-label="Admin sidebar"
        id="dashboard-sidenav"
        aria-hidden={!sidebarOpen}
      >
        <Link to="/" className="logo">
          <span className="logo logo-light">
            <span className="logo-lg">
              <img
                src={`${BACKOFFICE}/images/logo.png`}
                alt="logo"
                onError={(e) => {
                  e.target.src = "/src/assets/img/logo.png";
                }}
              />
            </span>
            <span className="logo-sm">
              <img
                src={`${BACKOFFICE}/images/logo-sm.png`}
                alt="small logo"
                onError={(e) => {
                  e.target.src = "/src/assets/img/logo.png";
                }}
              />
            </span>
          </span>
          <span className="logo logo-dark">
            <span className="logo-lg">
              <img
                src={`${BACKOFFICE}/images/logo-black.png`}
                alt="dark logo"
                onError={(e) => {
                  e.target.src = "/src/assets/img/logo.png";
                }}
              />
            </span>
            <span className="logo-sm">
              <img
                src={`${BACKOFFICE}/images/logo-sm.png`}
                alt="small logo"
                onError={(e) => {
                  e.target.src = "/src/assets/img/logo.png";
                }}
              />
            </span>
          </span>
        </Link>

        <button
          className="button-close-offcanvas"
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
        >
          <i className="ti ti-menu-2 align-middle" />
        </button>

        <div className="scrollbar" data-simplebar>
          <div
            className="sidenav-user"
            style={{
              background: `url(${BACKOFFICE}/images/user-bg-pattern.svg)`,
            }}
          >
            <div className="d-flex justify-content-between align-items-center">
              <div>
                <span className="avatar-md d-inline-block rounded-circle bg-primary-subtle text-primary fw-bold mb-2">
                  {initials}
                </span>
                <span className="sidenav-user-name fw-bold d-block">
                  {displayName || user?.email || "User"}
                </span>
                <span className="fs-12 fw-semibold">
                  {user?.role === "ADMIN" ? "Admin" : "User"}
                </span>
              </div>
            </div>
          </div>

          <div id="sidenav-menu">
            <ul className="side-nav">
              <li className="side-nav-title mt-2">Main</li>
              <li
                className={`side-nav-item ${location.pathname === "/dashboard" ? "active" : ""}`}
              >
                <Link to="/dashboard" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-dashboard" />
                  </span>
                  <span className="menu-text">Dashboard</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("users") ? "active" : ""}`}
              >
                <Link to="/dashboard/users" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-users" />
                  </span>
                  <span className="menu-text">Users</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("challenges") ? "active" : ""}`}
              >
                <Link to="/dashboard/challenges" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-code" />
                  </span>
                  <span className="menu-text">Challenges</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("solo-stages") ? "active" : ""}`}
              >
                <Link to="/dashboard/solo-stages" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-trophy" />
                  </span>
                  <span className="menu-text">Solo Stages</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("languages") ? "active" : ""}`}
              >
                <Link to="/dashboard/languages" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-code" />
                  </span>
                  <span className="menu-text">Languages</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("ranks") ? "active" : ""}`}
              >
                <Link to="/dashboard/ranks" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-wallet" />
                  </span>
                  <span className="menu-text">Ranks</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("badges") ? "active" : ""}`}
              >
                <Link to="/dashboard/badges" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-award" />
                  </span>
                  <span className="menu-text">Badges</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("support") ? "active" : ""}`}
              >
                <Link to="/dashboard/support" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-lifebuoy" />
                  </span>
                  <span className="menu-text">Support</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${
                  /^\/dashboard\/hackathons(\/|$)/.test(location.pathname)
                    ? "active"
                    : ""
                }`}
              >
                <Link to="/dashboard/hackathons" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-rocket" />
                  </span>
                  <span className="menu-text">Hackathons</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("project-reviews") ? "active" : ""}`}
              >
                <Link to="/dashboard/project-reviews" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-git-branch" />
                  </span>
                  <span className="menu-text">Project Reviews</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("analytics") ? "active" : ""}`}
              >
                <Link to="/dashboard/analytics" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-chart-donut-3" />
                  </span>
                  <span className="menu-text">Analytics</span>
                </Link>
              </li>
              <li
                className={`side-nav-item ${location.pathname.includes("path-levels") ? "active" : ""}`}
              >
                <Link to="/dashboard/path-levels" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-list-numbers" />
                  </span>
                  <span className="menu-text">Path levels</span>
                </Link>
              </li>
              <li className="side-nav-title mt-2">Site</li>
              <li className="side-nav-item">
                <Link to="/" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-home" />
                  </span>
                  <span className="menu-text">Back to site</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main
        id="dashboard-main"
        className="dashboard-main"
        aria-label="Dashboard main content"
      >
        <Outlet />
      </main>

      <DashboardFooter />

      {/* Theme Settings Offcanvas */}
      <div
        className="offcanvas offcanvas-end overflow-hidden"
        tabIndex={-1}
        id="theme-settings-offcanvas"
      >
        <div className="d-flex justify-content-between text-bg-primary gap-2 p-3">
          <div>
            <h5 className="mb-1 fw-bold text-white text-uppercase">
              Admin Customizer
            </h5>
            <p className="text-white text-opacity-75 fst-italic fw-medium mb-0">
              Configure layout and preferences.
            </p>
          </div>
          <div className="flex-grow-0">
            <button
              type="button"
              className="d-block btn btn-sm bg-white bg-opacity-25 text-white rounded-circle btn-icon"
              data-bs-dismiss="offcanvas"
            >
              <i className="ti ti-x fs-lg" />
            </button>
          </div>
        </div>
        <div className="offcanvas-body p-3">
          <p className="text-muted mb-0">Theme settings panel.</p>
        </div>
      </div>
    </div>
  );
}
