import { useEffect, useState, useMemo, useCallback } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import UserActionsMenu from "../components/UserActionsMenu";
import "./DashboardUsers.css";

import { API_BASE_URL } from "../config/api";
const API = API_BASE_URL;
const avatar = (name) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || "U")}&size=40&background=random`;

export default function DashboardUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchUsers = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/user/all`, {
        withCredentials: true,
      });
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err.response?.data?.message || "Unable to load users",
      );
      setUsers([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers(true);
  }, [fetchUsers]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  const filteredUsers = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return users;
    return users.filter(
      (u) =>
        (u.firstname || "").toLowerCase().includes(q) ||
        (u.lastname || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.role || "").toLowerCase().includes(q),
    );
  }, [users, search]);

  const totalPages = Math.ceil(filteredUsers.length / rowsPerPage) || 1;
  const start = (currentPage - 1) * rowsPerPage;
  const paginatedUsers = filteredUsers.slice(start, start + rowsPerPage);
  const activeCount = users.filter((u) => u.active !== false).length;

  const [openMenuId, setOpenMenuId] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [profileForm, setProfileForm] = useState({
    firstname: "",
    lastname: "",
    email: "",
  });
  const [submitError, setSubmitError] = useState(null);
  const [submitLoading, setSubmitLoading] = useState(false);

  // Languages and Ranks for user profile modal
  const [languages, setLanguages] = useState([]);
  const [ranks, setRanks] = useState([]);
  const [loadingLanguages, setLoadingLanguages] = useState(false);
  const [userRanks, setUserRanks] = useState({});

  const toggleMenu = useCallback(
    (id) => setOpenMenuId((prev) => (prev === id ? null : id)),
    [],
  );
  const closeMenu = useCallback(() => setOpenMenuId(null), []);

  const fetchLanguagesAndRanks = useCallback(async () => {
    try {
      setLoadingLanguages(true);
      const [langRes, rankRes] = await Promise.all([
        axios.get(`${API}/languages`, { withCredentials: true }),
        axios.get(`${API}/ranks`, { withCredentials: true }),
      ]);
      setLanguages(Array.isArray(langRes.data) ? langRes.data : []);
      setRanks(Array.isArray(rankRes.data) ? rankRes.data : []);
      setLoadingLanguages(false);
    } catch (err) {
      console.error("Error fetching languages/ranks:", err);
      setLoadingLanguages(false);
    }
  }, []);

  const openProfileModal = useCallback(
    (user) => {
      closeMenu();
      setEditingUser(user);
      setProfileForm({
        firstname: user.firstname || "",
        lastname: user.lastname || "",
        email: user.email || "",
      });
      setSubmitError(null);

      // Initialize user ranks from existing data
      const userRanksMap = {};
      if (user.ranks && Array.isArray(user.ranks)) {
        user.ranks.forEach((rank) => {
          userRanksMap[rank.languageId] = {
            rankId: rank.rankId,
            rank_points: rank.rank_points || 0,
          };
        });
      }
      setUserRanks(userRanksMap);

      // Fetch languages and ranks
      fetchLanguagesAndRanks();
    },
    [closeMenu, fetchLanguagesAndRanks],
  );

  const closeProfileModal = useCallback(() => {
    setEditingUser(null);
    setProfileForm({ firstname: "", lastname: "", email: "" });
    setUserRanks({});
    setLanguages([]);
    setRanks([]);
    setSubmitError(null);
  }, []);

  const handleDisableUser = useCallback(
    async (user) => {
      closeMenu();
      try {
        await axios.patch(
          `${API}/user/disable/${user._id}`,
          {},
          { withCredentials: true },
        );
        await fetchUsers(false);
      } catch (err) {
        setError(
          err.response?.data?.message || "Error while disabling",
        );
      }
    },
    [closeMenu, fetchUsers],
  );

  const handleEnableUser = useCallback(
    async (user) => {
      closeMenu();
      try {
        await axios.patch(
          `${API}/user/enable/${user._id}`,
          {},
          { withCredentials: true },
        );
        await fetchUsers(false);
      } catch (err) {
        setError(err.response?.data?.message || "Error while enabling");
      }
    },
    [closeMenu, fetchUsers],
  );

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setSubmitLoading(true);
    setSubmitError(null);
    try {
      // Update profile information
      await axios.patch(
        `${API}/user/update/${editingUser._id}`,
        {
          firstname: profileForm.firstname.trim(),
          lastname: profileForm.lastname.trim(),
          email: profileForm.email.trim(),
        },
        { withCredentials: true },
      );

      // Update user ranks
      for (const [languageId, rankData] of Object.entries(userRanks)) {
        if (rankData && rankData.rankId) {
          await axios.post(
            `${API}/user/${editingUser._id}/ranks`,
            {
              languageId,
              rankId: rankData.rankId,
              rank_points: rankData.rank_points,
            },
            { withCredentials: true },
          );
        }
      }

      await fetchUsers(false);
      closeProfileModal();
    } catch (err) {
      setSubmitError(
        err.response?.data?.message || "Error while updating",
      );
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="content-page" role="region" aria-label="Users management">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h1 className="page-main-title m-0 fs-4">Users</h1>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item">
                <Link to="/">League of Codes</Link>
              </li>
              <li className="breadcrumb-item">
                <Link to="/dashboard">Dashboard</Link>
              </li>
              <li className="breadcrumb-item active">Users</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="row row-cols-xxl-4 row-cols-md-2 row-cols-1 g-3 mb-3">
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">
                      Total users
                    </h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-primary-subtle text-primary rounded-circle fs-22">
                          <i className="ti ti-users" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">{users.length}</h3>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">
                      Active
                    </h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-success-subtle text-success rounded-circle fs-22">
                          <i className="ti ti-user-check" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">{activeCount}</h3>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">
                      Disabled
                    </h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-danger-subtle text-danger rounded-circle fs-22">
                          <i className="ti ti-user-off" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">
                        {users.length - activeCount}
                      </h3>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">
                      Administrateurs
                    </h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-warning-subtle text-warning rounded-circle fs-22">
                          <i className="ti ti-shield" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">
                        {users.filter((u) => u.role === "ADMIN").length}
                      </h3>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header border-light justify-content-between">
                <h4 className="card-title">User list</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input
                      type="search"
                      className="form-control"
                      placeholder="Search user..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setCurrentPage(1);
                      }}
                      aria-label="Search users by name, email or role"
                    />
                    <i className="ti ti-search app-search-icon text-muted" />
                  </div>
                  <select
                    className="form-select form-control my-1 my-md-0"
                    value={rowsPerPage}
                    onChange={(e) => {
                      setRowsPerPage(Number(e.target.value));
                      setCurrentPage(1);
                    }}
                    aria-label="Rows per page"
                  >
                    <option value={5}>5 lignes</option>
                    <option value={10}>10 lignes</option>
                    <option value={15}>15 lignes</option>
                    <option value={20}>20 lignes</option>
                    <option value={50}>50 lignes</option>
                  </select>
                </div>
              </div>
              <div className="bg-light bg-opacity-25 p-2 text-center border-bottom border-dashed">
                <p className="m-0">
                  <b>{activeCount}</b> active users out of{" "}
                  <span className="fw-medium">{users.length}</span>
                </p>
              </div>
              <div className="table-responsive">
                {loading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : error ? (
                  <div className="text-center py-5 text-danger">
                    <i className="ti ti-alert-circle fs-48 mb-2 d-block" />
                    <p className="mb-0">{error}</p>
                  </div>
                ) : (
                  <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0" aria-label="User list">
                    <thead>
                      <tr>
                        <th scope="col">User</th>
                        <th scope="col">Email</th>
                        <th scope="col">Role</th>
                        <th scope="col">Statut</th>
                        <th scope="col" style={{ width: 30 }} aria-hidden="true" />
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedUsers.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="text-center text-muted py-4"
                          >
                            No users found
                          </td>
                        </tr>
                      ) : (
                        paginatedUsers.map((u) => (
                          <tr key={u._id}>
                            <td>
                              <div className="d-flex align-items-center">
                                <img
                                  src={avatar(
                                    `${u.firstname || ""} ${u.lastname || ""}`.trim() ||
                                      u.email,
                                  )}
                                  alt=""
                                  className="avatar-sm rounded-circle me-2"
                                  aria-hidden="true"
                                />
                                <div>
                                  <span className="text-muted fs-12 sr-only">Name</span>
                                  <h5 className="fs-base mb-0">
                                    {[u.firstname, u.lastname]
                                      .filter(Boolean)
                                      .join(" ") || "—"}
                                  </h5>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="text-muted fs-12 sr-only">Email</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                {u.email || "—"}
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12 sr-only">Role</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                <span
                                  className={
                                    u.role === "ADMIN"
                                      ? "badge badge-soft-primary"
                                      : "badge badge-soft-secondary"
                                  }
                                >
                                  {u.role === "ADMIN" ? "Admin" : "User"}
                                </span>
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12 sr-only">Statut</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                {u.active !== false ? (
                                  <span className="badge badge-soft-success">
                                    <i className="ti ti-circle-filled fs-12 me-1" aria-hidden="true" />{" "}
                                    Active
                                  </span>
                                ) : (
                                  <span className="badge badge-soft-danger">
                                    <i className="ti ti-circle-filled fs-12 me-1" aria-hidden="true" />{" "}
                                    Disabled
                                  </span>
                                )}
                              </h5>
                            </td>
                            <td>
                              <UserActionsMenu
                                userId={u._id}
                                isOpen={openMenuId === u._id}
                                onToggle={toggleMenu}
                                onClose={closeMenu}
                                onEditProfile={() => openProfileModal(u)}
                                isActive={u.active}
                                onEnable={() => handleEnableUser(u)}
                                onDisable={() => handleDisableUser(u)}
                              />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
              {!loading && !error && filteredUsers.length > 0 && (
                <div className="card-footer border-0">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="text-muted">
                      Affichage de{" "}
                      <span className="fw-semibold">{start + 1}</span> to{" "}
                      <span className="fw-semibold">
                        {Math.min(start + rowsPerPage, filteredUsers.length)}
                      </span>{" "}
                      sur{" "}
                      <span className="fw-semibold">
                        {filteredUsers.length}
                      </span>{" "}
                      entries
                    </div>
                    <nav>
                      <ul className="pagination pagination-sm pagination-boxed mb-0 justify-content-center">
                        <li
                          className={`page-item ${currentPage <= 1 ? "disabled" : ""}`}
                        >
                          <a
                            href="#"
                            className="page-link"
                            onClick={(e) => {
                              e.preventDefault();
                              if (currentPage > 1) setCurrentPage((p) => p - 1);
                            }}
                            aria-label="Previous page"
                          >
                            <i className="ti ti-chevron-left" aria-hidden="true" />
                          </a>
                        </li>
                        {Array.from(
                          { length: Math.min(totalPages, 7) },
                          (_, i) => {
                            let p = i + 1;
                            if (totalPages > 7) {
                              const half = Math.floor(7 / 2);
                              const start = Math.max(
                                1,
                                Math.min(currentPage - half, totalPages - 6),
                              );
                              p = start + i;
                            }
                            return (
                              <li
                                key={p}
                                className={`page-item ${currentPage === p ? "active" : ""}`}
                              >
                                <a
                                  href="#"
                                  className="page-link"
                                  onClick={(e) => {
                                    e.preventDefault();
                                    setCurrentPage(p);
                                  }}
                                  aria-label={`Page ${p}`}
                                  aria-current={currentPage === p ? "page" : undefined}
                                >
                                  {p}
                                </a>
                              </li>
                            );
                          },
                        )}
                        <li
                          className={`page-item ${currentPage >= totalPages ? "disabled" : ""}`}
                        >
                          <a
                            href="#"
                            className="page-link"
                            onClick={(e) => {
                              e.preventDefault();
                              if (currentPage < totalPages)
                                setCurrentPage((p) => p + 1);
                            }}
                            aria-label="Next page"
                          >
                            <i className="ti ti-chevron-right" aria-hidden="true" />
                          </a>
                        </li>
                      </ul>
                    </nav>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit profile modal */}
      {editingUser && (
        <div className="user-form-modal-overlay" onClick={closeProfileModal}>
          <div className="user-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="user-form-modal__header">
              <h5 className="user-form-modal__title">Edit profile</h5>
              <button
                type="button"
                className="user-form-modal__close"
                onClick={closeProfileModal}
                aria-label="Close"
              >
                <i className="ti ti-x" aria-hidden="true" />
              </button>
            </div>
            <form
              onSubmit={handleProfileSubmit}
              className="user-form-modal__body"
            >
              {submitError && (
                <div className="user-form-modal__error">
                  <i className="ti ti-alert-circle me-2" />
                  {submitError}
                </div>
              )}
              <div className="mb-3">
                <label className="form-label">First name</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.firstname}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, firstname: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Last name</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.lastname}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, lastname: e.target.value }))
                  }
                  required
                />
              </div>
              <div className="mb-4">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={profileForm.email}
                  onChange={(e) =>
                    setProfileForm((f) => ({ ...f, email: e.target.value }))
                  }
                  required
                />
              </div>

              {/* Ranks Section */}
              <div className="mb-4">
                <h6 className="form-label">Ranks by Language</h6>
                {loadingLanguages ? (
                  <div className="text-center py-3">
                    <div
                      className="spinner-border spinner-border-sm text-primary"
                      role="status"
                    >
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : languages.length === 0 ? (
                  <p className="text-muted mb-0">No languages available</p>
                ) : (
                  <div className="row g-3">
                    {languages.map((lang) => (
                      <div key={lang._id} className="col-12">
                        <div className="row align-items-end gap-2">
                          <div className="col-auto">
                            <label className="form-label mb-2">
                              {lang.displayName || lang.name}
                            </label>
                          </div>
                          <div className="col flex-grow-1">
                            <select
                              className="form-select form-select-sm"
                              value={userRanks[lang._id]?.rankId || ""}
                              onChange={(e) =>
                                setUserRanks((prev) => ({
                                  ...prev,
                                  [lang._id]: {
                                    rankId: e.target.value,
                                    rank_points: prev[lang._id]?.rank_points || 0,
                                  },
                                }))
                              }
                            >
                              <option value="">
                                -- Select a rank --
                              </option>
                              {ranks.map((rank) => (
                                <option key={rank._id} value={rank._id}>
                                  {rank.name_rank}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="col-auto" style={{ minWidth: "120px" }}>
                            <input
                              type="number"
                              className="form-control form-control-sm"
                              placeholder="Points"
                              value={userRanks[lang._id]?.rank_points || ""}
                              onChange={(e) =>
                                setUserRanks((prev) => ({
                                  ...prev,
                                  [lang._id]: {
                                    rankId: prev[lang._id]?.rankId || "",
                                    rank_points: Number(e.target.value) || 0,
                                  },
                                }))
                              }
                              min="0"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="user-form-modal__footer">
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={closeProfileModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitLoading}
                >
                  {submitLoading ? (
                    <>
                      <span
                        className="spinner-border spinner-border-sm me-2"
                        role="status"
                        aria-hidden="true"
                      />
                      Enregistrement...
                    </>
                  ) : (
                    "Save"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="footer">
        <div className="container-fluid">
          <div className="row">
            <div className="col-md-6 text-center text-md-start">
              © {new Date().getFullYear()} Dashboard ·{" "}
              <span className="fw-semibold">Users</span>
            </div>
            <div className="col-md-6">
              <div className="text-md-end d-none d-md-block">
                <Link to="/">Back to site</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
