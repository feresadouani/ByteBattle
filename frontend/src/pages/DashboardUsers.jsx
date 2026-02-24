import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import UserActionsMenu from '../components/UserActionsMenu';
import './DashboardUsers.css';

const API = 'http://localhost:3000';
const avatar = (name) => `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'U')}&size=40&background=random`;

export default function DashboardUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchUsers = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/user/all`, { withCredentials: true });
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de charger les utilisateurs');
      setUsers([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => { fetchUsers(true); }, [fetchUsers]);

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
        (u.firstname || '').toLowerCase().includes(q) ||
        (u.lastname || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.role || '').toLowerCase().includes(q),
    );
  }, [users, search]);

  const totalPages = Math.ceil(filteredUsers.length / rowsPerPage) || 1;
  const start = (currentPage - 1) * rowsPerPage;
  const paginatedUsers = filteredUsers.slice(start, start + rowsPerPage);
  const activeCount = users.filter((u) => u.active !== false).length;

  const [openMenuId, setOpenMenuId] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [changingPasswordUser, setChangingPasswordUser] = useState(null);
  const [profileForm, setProfileForm] = useState({ firstname: '', lastname: '', email: '' });
  const [passwordForm, setPasswordForm] = useState({ password: '', confirmPassword: '' });
  const [submitError, setSubmitError] = useState(null);
  const [submitLoading, setSubmitLoading] = useState(false);

  // Languages and Ranks for user profile modal
  const [languages, setLanguages] = useState([]);
  const [ranks, setRanks] = useState([]);
  const [loadingLanguages, setLoadingLanguages] = useState(false);
  const [userRanks, setUserRanks] = useState({});

  const toggleMenu = useCallback((id) => setOpenMenuId((prev) => (prev === id ? null : id)), []);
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
      console.error('Error fetching languages/ranks:', err);
      setLoadingLanguages(false);
    }
  }, []);

  const openProfileModal = useCallback(
    (user) => {
      closeMenu();
      setEditingUser(user);
      setProfileForm({ firstname: user.firstname || '', lastname: user.lastname || '', email: user.email || '' });
      setSubmitError(null);
      
      // Initialize user ranks from existing data
      const userRanksMap = {};
      if (user.ranks && Array.isArray(user.ranks)) {
        user.ranks.forEach((rank) => {
          userRanksMap[rank.languageId] = rank.rankId;
        });
      }
      setUserRanks(userRanksMap);
      
      // Fetch languages and ranks
      fetchLanguagesAndRanks();
    },
    [closeMenu, fetchLanguagesAndRanks]
  );

  const openPasswordModal = useCallback((user) => {
    closeMenu();
    setChangingPasswordUser(user);
    setPasswordForm({ password: '', confirmPassword: '' });
    setSubmitError(null);
  }, [closeMenu]);

  const closeProfileModal = useCallback(() => {
    setEditingUser(null);
    setProfileForm({ firstname: '', lastname: '', email: '' });
    setUserRanks({});
    setLanguages([]);
    setRanks([]);
    setSubmitError(null);
  }, []);

  const closePasswordModal = useCallback(() => {
    setChangingPasswordUser(null);
    setPasswordForm({ password: '', confirmPassword: '' });
    setSubmitError(null);
  }, []);

  const handleDisableUser = useCallback(async (user) => {
    closeMenu();
    try {
      await axios.patch(`${API}/user/disable/${user._id}`, {}, { withCredentials: true });
      await fetchUsers(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la désactivation');
    }
  }, [closeMenu, fetchUsers]);

  const handleEnableUser = useCallback(async (user) => {
    closeMenu();
    try {
      await axios.patch(`${API}/user/enable/${user._id}`, {}, { withCredentials: true });
      await fetchUsers(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de l\'activation');
    }
  }, [closeMenu, fetchUsers]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setSubmitLoading(true);
    setSubmitError(null);
    try {
      // Update profile information
      await axios.patch(`${API}/user/update/${editingUser._id}`, {
        firstname: profileForm.firstname.trim(),
        lastname: profileForm.lastname.trim(),
        email: profileForm.email.trim(),
      }, { withCredentials: true });

      // Update user ranks
      for (const [languageId, rankId] of Object.entries(userRanks)) {
        if (rankId) {
          await axios.post(
            `${API}/user/${editingUser._id}/ranks`,
            { languageId, rankId },
            { withCredentials: true }
          );
        }
      }

      await fetchUsers(false);
      closeProfileModal();
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Erreur lors de la mise à jour');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!changingPasswordUser) return;
    if (passwordForm.password !== passwordForm.confirmPassword) {
      setSubmitError('Les mots de passe ne correspondent pas');
      return;
    }
    if (passwordForm.password.length < 6) {
      setSubmitError('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }
    setSubmitLoading(true);
    setSubmitError(null);
    try {
      await axios.patch(`${API}/user/updatepassword/${changingPasswordUser._id}`, {
        newPassword: passwordForm.password,
      }, { withCredentials: true });
      await fetchUsers(false);
      closePasswordModal();
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Erreur lors du changement de mot de passe');
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="content-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Utilisateurs</h4>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Utilisateurs</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="row row-cols-xxl-4 row-cols-md-2 row-cols-1 g-3 mb-3">
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Total utilisateurs</h5>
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
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Actifs</h5>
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
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Désactivés</h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-danger-subtle text-danger rounded-circle fs-22">
                          <i className="ti ti-user-off" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">{users.length - activeCount}</h3>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Administrateurs</h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-warning-subtle text-warning rounded-circle fs-22">
                          <i className="ti ti-shield" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">{users.filter((u) => u.role === 'ADMIN').length}</h3>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header border-light justify-content-between">
                <h4 className="card-title">Liste des utilisateurs</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Rechercher utilisateur..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setCurrentPage(1);
                      }}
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
                  <b>{activeCount}</b> utilisateurs actifs sur <span className="fw-medium">{users.length}</span>
                </p>
              </div>
              <div className="table-responsive">
                {loading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Chargement...</span>
                    </div>
                  </div>
                ) : error ? (
                  <div className="text-center py-5 text-danger">
                    <i className="ti ti-alert-circle fs-48 mb-2 d-block" />
                    <p className="mb-0">{error}</p>
                  </div>
                ) : (
                  <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                    <thead>
                      <tr>
                        <th>Utilisateur</th>
                        <th>Email</th>
                        <th>Rôle</th>
                        <th>Statut</th>
                        <th style={{ width: 30 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedUsers.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="text-center text-muted py-4">
                            Aucun utilisateur trouvé
                          </td>
                        </tr>
                      ) : (
                        paginatedUsers.map((u) => (
                          <tr key={u._id}>
                            <td>
                              <div className="d-flex align-items-center">
                                <img
                                  src={avatar(`${u.firstname || ''} ${u.lastname || ''}`.trim() || u.email)}
                                  alt=""
                                  className="avatar-sm rounded-circle me-2"
                                />
                                <div>
                                  <span className="text-muted fs-12">Nom</span>
                                  <h5 className="fs-base mb-0">
                                    {[u.firstname, u.lastname].filter(Boolean).join(' ') || '—'}
                                  </h5>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Email</span>
                              <h5 className="fs-base mb-0 fw-normal">{u.email || '—'}</h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Rôle</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                <span
                                  className={
                                    u.role === 'ADMIN'
                                      ? 'badge badge-soft-primary'
                                      : 'badge badge-soft-secondary'
                                  }
                                >
                                  {u.role === 'ADMIN' ? 'Admin' : 'Utilisateur'}
                                </span>
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Statut</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                {u.active !== false ? (
                                  <span className="badge badge-soft-success">
                                    <i className="ti ti-circle-filled fs-12 me-1" /> Actif
                                  </span>
                                ) : (
                                  <span className="badge badge-soft-danger">
                                    <i className="ti ti-circle-filled fs-12 me-1" /> Désactivé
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
                                onEditPassword={() => openPasswordModal(u)}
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
                      Affichage de <span className="fw-semibold">{start + 1}</span> à{' '}
                      <span className="fw-semibold">{Math.min(start + rowsPerPage, filteredUsers.length)}</span> sur{' '}
                      <span className="fw-semibold">{filteredUsers.length}</span> entrées
                    </div>
                    <nav>
                      <ul className="pagination pagination-sm pagination-boxed mb-0 justify-content-center">
                        <li className={`page-item ${currentPage <= 1 ? 'disabled' : ''}`}>
                          <a
                            href="#"
                            className="page-link"
                            onClick={(e) => {
                              e.preventDefault();
                              if (currentPage > 1) setCurrentPage((p) => p - 1);
                            }}
                          >
                            <i className="ti ti-chevron-left" />
                          </a>
                        </li>
                        {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                          let p = i + 1;
                          if (totalPages > 7) {
                            const half = Math.floor(7 / 2);
                            const start = Math.max(1, Math.min(currentPage - half, totalPages - 6));
                            p = start + i;
                          }
                          return (
                          <li key={p} className={`page-item ${currentPage === p ? 'active' : ''}`}>
                            <a
                              href="#"
                              className="page-link"
                              onClick={(e) => {
                                e.preventDefault();
                                setCurrentPage(p);
                              }}
                            >
                              {p}
                            </a>
                          </li>
                          );
                        })}
                        <li className={`page-item ${currentPage >= totalPages ? 'disabled' : ''}`}>
                          <a
                            href="#"
                            className="page-link"
                            onClick={(e) => {
                              e.preventDefault();
                              if (currentPage < totalPages) setCurrentPage((p) => p + 1);
                            }}
                          >
                            <i className="ti ti-chevron-right" />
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

      {/* Modal Modifier profil */}
      {editingUser && (
        <div className="user-form-modal-overlay" onClick={closeProfileModal}>
          <div className="user-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="user-form-modal__header">
              <h5 className="user-form-modal__title">Modifier le profil</h5>
              <button type="button" className="user-form-modal__close" onClick={closeProfileModal} aria-label="Fermer">
                <i className="ti ti-x" />
              </button>
            </div>
            <form onSubmit={handleProfileSubmit} className="user-form-modal__body">
              {submitError && (
                <div className="user-form-modal__error">
                  <i className="ti ti-alert-circle me-2" />
                  {submitError}
                </div>
              )}
              <div className="mb-3">
                <label className="form-label">Prénom</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.firstname}
                  onChange={(e) => setProfileForm((f) => ({ ...f, firstname: e.target.value }))}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Nom</label>
                <input
                  type="text"
                  className="form-control"
                  value={profileForm.lastname}
                  onChange={(e) => setProfileForm((f) => ({ ...f, lastname: e.target.value }))}
                  required
                />
              </div>
              <div className="mb-4">
                <label className="form-label">Email</label>
                <input
                  type="email"
                  className="form-control"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
                  required
                />
              </div>

              {/* Ranks Section */}
              <div className="mb-4">
                <h6 className="form-label">Rangs par Langage</h6>
                {loadingLanguages ? (
                  <div className="text-center py-3">
                    <div className="spinner-border spinner-border-sm text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : languages.length === 0 ? (
                  <p className="text-muted mb-0">Aucun langage disponible</p>
                ) : (
                  <div className="row g-3">
                    {languages.map((lang) => (
                      <div key={lang._id} className="col-12">
                        <div className="row align-items-end gap-2">
                          <div className="col-auto">
                            <label className="form-label mb-2">{lang.displayName || lang.name}</label>
                          </div>
                          <div className="col-auto flex-grow-1">
                            <select
                              className="form-select form-select-sm"
                              value={userRanks[lang._id] || ''}
                              onChange={(e) =>
                                setUserRanks((prev) => ({
                                  ...prev,
                                  [lang._id]: e.target.value,
                                }))
                              }
                            >
                              <option value="">-- Sélectionner un rang --</option>
                              {ranks.map((rank) => (
                                <option key={rank._id} value={rank._id}>
                                  {rank.name_rank}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <div className="user-form-modal__footer">
                <button type="button" className="btn btn-light" onClick={closeProfileModal}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                  {submitLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      Enregistrement...
                    </>
                  ) : (
                    'Enregistrer'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Changer mot de passe */}
      {changingPasswordUser && (
        <div className="user-form-modal-overlay" onClick={closePasswordModal}>
          <div className="user-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="user-form-modal__header">
              <h5 className="user-form-modal__title">Changer le mot de passe</h5>
              <button type="button" className="user-form-modal__close" onClick={closePasswordModal} aria-label="Fermer">
                <i className="ti ti-x" />
              </button>
            </div>
            <form onSubmit={handlePasswordSubmit} className="user-form-modal__body">
              {submitError && (
                <div className="user-form-modal__error">
                  <i className="ti ti-alert-circle me-2" />
                  {submitError}
                </div>
              )}
              <div className="mb-3">
                <label className="form-label">Nouveau mot de passe</label>
                <input
                  type="password"
                  className="form-control"
                  value={passwordForm.password}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, password: e.target.value }))}
                  placeholder="Minimum 6 caractères"
                  required
                />
              </div>
              <div className="mb-4">
                <label className="form-label">Confirmer le mot de passe</label>
                <input
                  type="password"
                  className="form-control"
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                  placeholder="Confirmer le mot de passe"
                  required
                />
              </div>
              <div className="user-form-modal__footer">
                <button type="button" className="btn btn-light" onClick={closePasswordModal}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                  {submitLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      Enregistrement...
                    </>
                  ) : (
                    'Enregistrer'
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
              © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">Utilisateurs</span>
            </div>
            <div className="col-md-6">
              <div className="text-md-end d-none d-md-block">
                <Link to="/">Retour au site</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
