import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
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

  useEffect(() => {
    const fetchUsers = async () => {
      try {
        setLoading(true);
        setError(null);
        const { data } = await axios.get(`${API}/user/all`, { withCredentials: true });
        setUsers(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Impossible de charger les utilisateurs');
        setUsers([]);
      } finally {
        setLoading(false);
      }
    };
    fetchUsers();
  }, []);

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
                              <div className="dropdown users-table-dropdown">
                                <button
                                  type="button"
                                  className="users-table-dropdown__trigger"
                                  data-bs-toggle="dropdown"
                                  data-bs-boundary="viewport"
                                  aria-expanded="false"
                                  aria-haspopup="true"
                                >
                                  <i className="ti ti-dots-vertical" />
                                </button>
                                <ul className="dropdown-menu dropdown-menu-end">
                                  <li>
                                    <button type="button" className="dropdown-item" data-action="edit">
                                      <i className="ti ti-edit users-table-dropdown__icon" />
                                      Modifier
                                    </button>
                                  </li>
                                  <li>
                                    <button type="button" className="dropdown-item" data-action="password">
                                      <i className="ti ti-lock users-table-dropdown__icon" />
                                      Changer mot de passe
                                    </button>
                                  </li>
                                  <li>
                                    <button type="button" className="dropdown-item dropdown-item--danger" data-action="archive">
                                      <i className="ti ti-archive users-table-dropdown__icon" />
                                      Archiver
                                    </button>
                                  </li>
                                </ul>
                              </div>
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
