import { useEffect, useState, useRef } from "react";
import { Outlet, Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import "./Dashboard.css";

const BACKOFFICE = "/backoffice";

export default function DashboardLayout() {
  const [scriptsLoaded, setScriptsLoaded] = useState(false);
  const [assetsReady, setAssetsReady] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { user, loading, logout } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login", { replace: true });
    } else if (!loading && user && user.role !== "ADMIN") {
      navigate("/", { replace: true });
    }
  }, [user, loading, navigate]);

  if (loading || !user || user.role !== "ADMIN") {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-100">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  const handleLogout = async () => {
    await logout();
    navigate("/login");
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
    return () => document.documentElement.removeAttribute("data-dashboard");
  }, []);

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
    let pending = 2;
    const onLoad = () => {
      pending--;
      if (pending <= 0) setAssetsReady(true);
    };
    ["vendors.min.css", "app.min.css"].forEach((file) => {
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
    return (
      <div
        className="d-flex justify-content-center align-items-center min-vh-100"
        style={{ background: "#f3f6f9" }}
      >
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="wrapper">
      {/* Topbar */}
      <header className="app-topbar">
        <div className="container-fluid topbar-menu d-flex justify-content-between align-items-center flex-wrap">
          <div className="d-flex align-items-center gap-2">
            <div className="logo-topbar">
              <Link to="/" className="logo-light">
                <span className="logo-lg">
                  <img
                    src={`${BACKOFFICE}/images/logo.png`}
                    alt="logo"
                    onError={(e) => {
                      e.target.src = "/vite.svg";
                    }}
                  />
                </span>
                <span className="logo-sm">
                  <img
                    src={`${BACKOFFICE}/images/logo-sm.png`}
                    alt="small logo"
                    onError={(e) => {
                      e.target.src = "/vite.svg";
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
                      e.target.src = "/vite.svg";
                    }}
                  />
                </span>
                <span className="logo-sm">
                  <img
                    src={`${BACKOFFICE}/images/logo-sm.png`}
                    alt="small logo"
                    onError={(e) => {
                      e.target.src = "/vite.svg";
                    }}
                  />
                </span>
              </Link>
            </div>

            <button
              className="sidenav-toggle-button btn btn-primary btn-icon"
              type="button"
              data-sidenav-toggle
            >
              <i className="ti ti-menu-4" />
            </button>

            <button
              className="topnav-toggle-button px-2 d-none d-lg-flex"
              type="button"
              data-bs-toggle="collapse"
              data-bs-target="#topnav-menu"
            >
              <i className="ti ti-menu-4" />
            </button>

            <div
              id="search-box-rounded"
              className="app-search d-none d-xl-flex"
            >
              <input
                type="search"
                className="form-control rounded-pill topbar-search"
                name="search"
                placeholder="Quick Search..."
              />
              <i className="ti ti-search app-search-icon text-muted" />
            </div>

            <div id="megamenu-columns" className="topbar-item d-none d-md-flex">
              <div className="dropdown">
                <button
                  className="topbar-link btn fw-medium btn-link dropdown-toggle drop-arrow-none px-2"
                  data-bs-toggle="dropdown"
                  type="button"
                >
                  Mega Menu
                  <i className="ti ti-chevron-down ms-1" />
                </button>
                <div className="dropdown-menu dropdown-menu-xxl p-0">
                  <div className="row g-0">
                    <div className="col-md-4">
                      <div className="p-2">
                        <h5 className="mb-1 fw-semibold fs-sm dropdown-header">
                          Dashboard &amp; Analytics
                        </h5>
                        <ul className="list-unstyled megamenu-list">
                          <li>
                            <a href="#!" className="dropdown-item">
                              <i className="ti ti-chevron-right align-middle me-1 text-muted" />
                              Sales Dashboard
                            </a>
                          </li>
                          <li>
                            <a href="#!" className="dropdown-item">
                              <i className="ti ti-chevron-right align-middle me-1 text-muted" />
                              Marketing Dashboard
                            </a>
                          </li>
                          <li>
                            <a href="#!" className="dropdown-item">
                              <i className="ti ti-chevron-right align-middle me-1 text-muted" />
                              Finance Overview
                            </a>
                          </li>
                        </ul>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="p-2">
                        <h5 className="mb-1 fw-semibold fs-sm dropdown-header">
                          Project Management
                        </h5>
                        <ul className="list-unstyled megamenu-list">
                          <li>
                            <a href="#!" className="dropdown-item">
                              <i className="ti ti-minus align-middle me-1 text-muted" />
                              Kanban Workflow
                            </a>
                          </li>
                          <li>
                            <a href="#!" className="dropdown-item">
                              <i className="ti ti-minus align-middle me-1 text-muted" />
                              Project Timeline
                            </a>
                          </li>
                          <li>
                            <a href="#!" className="dropdown-item">
                              <i className="ti ti-minus align-middle me-1 text-muted" />
                              Task Management
                            </a>
                          </li>
                        </ul>
                      </div>
                    </div>
                    <div className="col-md-4">
                      <div className="p-2 bg-light bg-opacity-50">
                        <h5 className="mb-1 fw-semibold fs-sm dropdown-header">
                          User Management
                        </h5>
                        <ul className="list-unstyled megamenu-list">
                          <li>
                            <a href="#!" className="dropdown-item">
                              <i className="ti ti-chevron-right align-middle me-1 text-muted" />
                              User Profiles
                            </a>
                          </li>
                          <li>
                            <a href="#!" className="dropdown-item">
                              <i className="ti ti-chevron-right align-middle me-1 text-muted" />
                              Access Control
                            </a>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div id="megamenu-apps" className="topbar-item d-none d-md-flex">
              <div className="dropdown">
                <button
                  className="topbar-link btn fw-medium btn-link dropdown-toggle drop-arrow-none px-2"
                  data-bs-toggle="dropdown"
                  type="button"
                >
                  Apps
                  <i className="ti ti-chevron-down ms-1" />
                </button>
                <div className="dropdown-menu dropdown-menu-xxl p-0">
                  <div className="row g-0">
                    <div className="col-sm-6">
                      <div className="p-2">
                        <Link to="/dashboard" className="dropdown-item my-2">
                          <span className="d-flex align-items-center">
                            <span className="avatar-md me-2">
                              <span className="avatar-title bg-primary-subtle text-primary border border-light rounded">
                                <i className="ti ti-briefcase fs-22" />
                              </span>
                            </span>
                            <span>
                              <h5 className="fs-base mb-0 lh-base">Projects</h5>
                              <span className="text-muted fs-12">
                                Tasks &amp; timelines
                              </span>
                            </span>
                          </span>
                        </Link>
                        <a href="#!" className="dropdown-item my-2">
                          <span className="d-flex align-items-center">
                            <span className="avatar-md me-2">
                              <span className="avatar-title text-success border border-light bg-light bg-opacity-50 rounded">
                                <i className="ti ti-message fs-22" />
                              </span>
                            </span>
                            <span>
                              <h5 className="fs-base mb-0 lh-base">Chat</h5>
                              <span className="text-muted fs-12">
                                Team conversations
                              </span>
                            </span>
                          </span>
                        </a>
                        <a href="#!" className="dropdown-item my-2">
                          <span className="d-flex align-items-center">
                            <span className="avatar-md me-2">
                              <span className="avatar-title text-warning border border-light bg-light bg-opacity-50 rounded">
                                <i className="ti ti-calendar fs-22" />
                              </span>
                            </span>
                            <span>
                              <h5 className="fs-base mb-0 lh-base">Calendar</h5>
                              <span className="text-muted fs-12">
                                Events and reminders
                              </span>
                            </span>
                          </span>
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            <div id="theme-dropdown" className="topbar-item d-none d-sm-flex">
              <div className="dropdown">
                <button
                  className="topbar-link"
                  data-bs-toggle="dropdown"
                  type="button"
                  aria-haspopup="false"
                  aria-expanded="false"
                >
                  <i className="ti ti-sun topbar-link-icon" />
                </button>
                <div className="dropdown-menu dropdown-menu-end">
                  <label className="dropdown-item cursor-pointer">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="data-bs-theme"
                      value="light"
                      style={{ display: "none" }}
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
                      style={{ display: "none" }}
                    />
                    <i className="ti ti-moon align-middle me-1 fs-16" />
                    <span className="align-middle">Dark</span>
                  </label>
                </div>
              </div>
            </div>

            <div
              id="apps-dropdown-grid"
              className="topbar-item d-none d-xl-flex"
            >
              <div className="dropdown">
                <button
                  className="topbar-link dropdown-toggle drop-arrow-none"
                  data-bs-toggle="dropdown"
                  type="button"
                  data-bs-auto-close="outside"
                  aria-haspopup="false"
                  aria-expanded="false"
                >
                  <i className="ti ti-apps topbar-link-icon" />
                </button>
                <div className="dropdown-menu dropdown-menu-lg p-2 dropdown-menu-end">
                  <div className="row align-items-center g-1">
                    <div className="col-4">
                      <a
                        href="#!"
                        className="dropdown-item border border-dashed rounded text-center py-2"
                      >
                        <span className="avatar-sm d-block mx-auto mb-1">
                          <span className="avatar-title text-bg-light rounded-circle">
                            <i className="ti ti-shopping-cart fs-18" />
                          </span>
                        </span>
                        <span className="align-middle fw-medium d-block">
                          Ecommerce
                        </span>
                      </a>
                    </div>
                    <div className="col-4">
                      <a
                        href="#!"
                        className="dropdown-item border border-dashed rounded text-center py-2"
                      >
                        <span className="avatar-sm d-block mx-auto mb-1">
                          <span className="avatar-title text-bg-light rounded-circle">
                            <i className="ti ti-message fs-18" />
                          </span>
                        </span>
                        <span className="align-middle fw-medium d-block">
                          Chat
                        </span>
                      </a>
                    </div>
                    <div className="col-4">
                      <Link
                        to="/dashboard"
                        className="dropdown-item border border-dashed rounded text-center py-2"
                      >
                        <span className="avatar-sm d-block mx-auto mb-1">
                          <span className="avatar-title text-bg-light rounded-circle">
                            <i className="ti ti-briefcase fs-18" />
                          </span>
                        </span>
                        <span className="align-middle fw-medium d-block">
                          Projects
                        </span>
                      </Link>
                    </div>
                    <div className="col-4">
                      <a
                        href="#!"
                        className="dropdown-item border border-dashed rounded text-center py-2"
                      >
                        <span className="avatar-sm d-block mx-auto mb-1">
                          <span className="avatar-title text-bg-light rounded-circle">
                            <i className="ti ti-calendar fs-18" />
                          </span>
                        </span>
                        <span className="align-middle fw-medium d-block">
                          Calendar
                        </span>
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div id="notification-dropdown-people" className="topbar-item">
              <div className="dropdown">
                <button
                  className="topbar-link dropdown-toggle drop-arrow-none"
                  data-bs-toggle="dropdown"
                  type="button"
                >
                  <i className="ti ti-bell topbar-link-icon" />
                  <span className="badge text-bg-danger badge-circle topbar-badge">
                    5
                  </span>
                </button>
                <div className="dropdown-menu dropdown-menu-end p-0 dropdown-menu-lg">
                  <div className="px-3 py-2 border-bottom">
                    <h6 className="m-0 fs-md fw-semibold">Notifications</h6>
                  </div>
                  <a href="#!" className="dropdown-item py-2">
                    You have 5 new notifications
                  </a>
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
                data-toggle="fullscreen"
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

      {/* Sidebar */}
      <div className="sidenav-menu">
        <Link to="/" className="logo">
          <span className="logo logo-light">
            <span className="logo-lg">
              <img
                src={`${BACKOFFICE}/images/logo.png`}
                alt="logo"
                onError={(e) => {
                  e.target.src = "/vite.svg";
                }}
              />
            </span>
            <span className="logo-sm">
              <img
                src={`${BACKOFFICE}/images/logo-sm.png`}
                alt="small logo"
                onError={(e) => {
                  e.target.src = "/vite.svg";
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
                  e.target.src = "/vite.svg";
                }}
              />
            </span>
            <span className="logo-sm">
              <img
                src={`${BACKOFFICE}/images/logo-sm.png`}
                alt="small logo"
                onError={(e) => {
                  e.target.src = "/vite.svg";
                }}
              />
            </span>
          </span>
        </Link>

        <button className="button-on-hover" type="button">
          <i className="ti ti-circle align-middle" />
        </button>
        <button className="button-close-offcanvas" type="button">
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
                className={`side-nav-item ${location.pathname.includes("dashboard") ? "active" : ""}`}
              >
                <a
                  data-bs-toggle="collapse"
                  href="#dashboards"
                  aria-expanded="true"
                  aria-controls="dashboards"
                  className="side-nav-link"
                >
                  <span className="menu-icon">
                    <i className="ti ti-dashboard" />
                  </span>
                  <span className="menu-text">Dashboards</span>
                  <span className="menu-arrow" />
                </a>
                <div
                  className="collapse show"
                  id="dashboards"
                  style={{ height: "auto" }}
                >
                  <ul className="sub-menu">
                    <li className="side-nav-item active">
                      <Link to="/dashboard" className="side-nav-link">
                        <span className="menu-text">Projects</span>
                      </Link>
                    </li>
                  </ul>
                </div>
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
                className={`side-nav-item ${location.pathname.includes("path-levels") ? "active" : ""}`}
              >
                <Link to="/dashboard/path-levels" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-list-numbers" />
                  </span>
                  <span className="menu-text">Niveaux parcours</span>
                </Link>
              </li>
              <li className="side-nav-title mt-2">Site</li>
              <li className="side-nav-item">
                <Link to="/" className="side-nav-link">
                  <span className="menu-icon">
                    <i className="ti ti-home" />
                  </span>
                  <span className="menu-text">Back to Home</span>
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <Outlet />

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
