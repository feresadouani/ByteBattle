import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;
const avatar = (name, i) =>
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name || 'U')}&size=40&background=random`;

const statusTicketBadge = (status) => {
  if (status === 'OPEN') return 'badge-soft-info';
  if (status === 'IN_PROGRESS') return 'badge-soft-warning';
  if (status === 'CLOSED') return 'badge-soft-success';
  return 'badge-soft-secondary';
};

const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export default function DashboardProjects() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [stats, setStats] = useState(null);
  const [recentUsers, setRecentUsers] = useState([]);
  const [recentTickets, setRecentTickets] = useState([]);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/admin/dashboard`, {
        withCredentials: true,
      });
      setStats(data.stats || null);
      setRecentUsers(Array.isArray(data.recentUsers) ? data.recentUsers : []);
      setRecentTickets(Array.isArray(data.recentTickets) ? data.recentTickets : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load dashboard data');
      setStats(null);
      setRecentUsers([]);
      setRecentTickets([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 300);
    return () => clearTimeout(t);
  }, [loading]);

  if (loading && !stats) {
    return (
      <div className="content-page">
        <div className="container-fluid d-flex justify-content-center align-items-center min-vh-50">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="content-page" role="region" aria-label="Dashboard home">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h1 className="page-main-title m-0 fs-4">Dashboard</h1>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Home</li>
            </ol>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger alert-dismissible fade show" role="alert">
            {error}
            <button type="button" className="btn-close" onClick={() => setError(null)} aria-label="Close" />
          </div>
        )}

        <div className="row">
          <div className="col-xxl-9">
            {/* Stats cards */}
            <section className="card" aria-label="Platform statistics">
              <div className="card-body p-0">
                <div className="row row-cols-xxl-5 row-cols-md-3 row-cols-1 g-0 text-center align-items-center">
                  <div className="col border-end border-light border-dashed">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Users</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-primary-subtle text-primary rounded-circle fs-22">
                            <i className="ti ti-users" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold">{stats?.users ?? 0}</h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <Link to="/dashboard/users" className="text-primary text-decoration-none">View all</Link>
                      </p>
                    </div>
                  </div>
                  <div className="col border-end border-light border-dashed">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Challenges</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-success-subtle text-success rounded-circle fs-22">
                            <i className="ti ti-code" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold">{stats?.challenges ?? 0}</h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <Link to="/dashboard/challenges" className="text-success text-decoration-none">View all</Link>
                      </p>
                    </div>
                  </div>
                  <div className="col border-end border-light border-dashed">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Competitions</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-warning-subtle text-warning rounded-circle fs-22">
                            <i className="ti ti-trophy" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold">{stats?.competitions ?? 0}</h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <span className="text-nowrap">Total created</span>
                      </p>
                    </div>
                  </div>
                  <div className="col border-end border-light border-dashed">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Support tickets</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-info-subtle text-info rounded-circle fs-22">
                            <i className="ti ti-headset" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold">{stats?.supportTickets ?? 0}</h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <Link to="/dashboard/support" className="text-info text-decoration-none">View all</Link>
                      </p>
                    </div>
                  </div>
                  <div className="col">
                    <div className="mt-3 mt-md-0 p-3">
                      <h5 className="text-muted fs-13 text-uppercase">Open tickets</h5>
                      <div className="d-flex align-items-center justify-content-center gap-2 my-3">
                        <div className="avatar-sm flex-shrink-0">
                          <span className="avatar-title bg-secondary-subtle text-secondary rounded-circle fs-22">
                            <i className="ti ti-message-circle" />
                          </span>
                        </div>
                        <h3 className="mb-0 fw-bold">{stats?.supportOpen ?? 0}</h3>
                      </div>
                      <p className="mb-0 text-muted">
                        <span className="text-nowrap">{stats?.supportClosed ?? 0} closed</span>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Support breakdown + Summary */}
            <div className="row">
              <div className="col-xl-4">
                <div className="card card-h-100">
                  <div className="card-header justify-content-between">
                    <h4 className="card-title">Support – Breakdown</h4>
                    <Link to="/dashboard/support" className="btn btn-sm btn-soft-primary">View all</Link>
                  </div>
                  <div className="card-body pt-0">
                    <div className="row mt-2">
                      <div className="col-12">
                        <div className="d-flex justify-content-between align-items-center p-2 border-bottom border-light">
                          <div>
                            <i className="ti ti-circle-filled fs-12 align-middle me-1 text-info" />
                            <span className="align-middle fw-semibold">Open</span>
                          </div>
                          <span className="fw-semibold">{stats?.supportOpen ?? 0}</span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center p-2 border-bottom border-light">
                          <div>
                            <i className="ti ti-circle-filled fs-12 align-middle me-1 text-warning" />
                            <span className="align-middle fw-semibold">In progress</span>
                          </div>
                          <span className="fw-semibold">{(stats?.supportTickets ?? 0) - (stats?.supportOpen ?? 0) - (stats?.supportClosed ?? 0)}</span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center p-2">
                          <div>
                            <i className="ti ti-circle-filled fs-12 align-middle me-1 text-success" />
                            <span className="align-middle fw-semibold">Closed</span>
                          </div>
                          <span className="fw-semibold">{stats?.supportClosed ?? 0}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-xl-8">
                <div className="card card-h-100">
                  <div className="card-header justify-content-between">
                    <h4 className="card-title">Platform summary</h4>
                  </div>
                  <div className="card-body">
                    <div className="row text-center g-2">
                      <div className="col-6 col-md-3">
                        <div className="border bg-light-subtle border-dashed border-light p-3 rounded">
                          <h4 className="mb-0">{stats?.users ?? 0}</h4>
                          <p className="mb-0 text-muted small">Users</p>
                        </div>
                      </div>
                      <div className="col-6 col-md-3">
                        <div className="border bg-light-subtle border-dashed border-light p-3 rounded">
                          <h4 className="mb-0">{stats?.challenges ?? 0}</h4>
                          <p className="mb-0 text-muted small">Challenges</p>
                        </div>
                      </div>
                      <div className="col-6 col-md-3">
                        <div className="border bg-light-subtle border-dashed border-light p-3 rounded">
                          <h4 className="mb-0">{stats?.competitions ?? 0}</h4>
                          <p className="mb-0 text-muted small">Competitions</p>
                        </div>
                      </div>
                      <div className="col-6 col-md-3">
                        <div className="border bg-light-subtle border-dashed border-light p-3 rounded">
                          <h4 className="mb-0">{stats?.supportTickets ?? 0}</h4>
                          <p className="mb-0 text-muted small">Tickets</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-xxl-3">
            <div className="card">
              <div className="card-body">
                <h4 className="card-title mb-3">Quick access</h4>
                <ul className="list-unstyled mb-0">
                  <li className="mb-2">
                    <Link to="/dashboard/users" className="d-flex align-items-center gap-2 p-2 rounded hover-bg-light text-body">
                      <i className="ti ti-users fs-5 text-primary" />
                      <span>Users</span>
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link to="/dashboard/challenges" className="d-flex align-items-center gap-2 p-2 rounded hover-bg-light text-body">
                      <i className="ti ti-code fs-5 text-success" />
                      <span>Challenges</span>
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link to="/dashboard/languages" className="d-flex align-items-center gap-2 p-2 rounded hover-bg-light text-body">
                      <i className="ti ti-language fs-5 text-info" />
                      <span>Languages</span>
                    </Link>
                  </li>
                  <li className="mb-2">
                    <Link to="/dashboard/ranks" className="d-flex align-items-center gap-2 p-2 rounded hover-bg-light text-body">
                      <i className="ti ti-medal fs-5 text-warning" />
                      <span>Ranks</span>
                    </Link>
                  </li>
                  <li>
                    <Link to="/dashboard/support" className="d-flex align-items-center gap-2 p-2 rounded hover-bg-light text-body">
                      <i className="ti ti-headset fs-5 text-secondary" />
                      <span>Support</span>
                    </Link>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Tableaux */}
        <div className="row">
          <div className="col-xxl-6">
            <div className="card">
              <div className="card-header border-light justify-content-between d-flex align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0 text-dark">Latest users</h4>
                <Link to="/dashboard/users" className="btn btn-sm btn-soft-primary">View all</Link>
              </div>
              <div className="bg-light bg-opacity-25 p-2 text-center border-bottom border-dashed">
                <p className="m-0 text-dark"><b>{recentUsers.length}</b> recent users</p>
              </div>
              <div className="table-responsive">
                <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0" aria-label="Latest users">
                  <thead>
                    <tr>
                      <th scope="col">User</th>
                      <th scope="col">Email</th>
                      <th scope="col">Role</th>
                      <th scope="col">Status</th>
                      <th scope="col" style={{ width: 30 }} aria-hidden="true"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentUsers.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="text-center text-muted py-4">No users</td>
                      </tr>
                    ) : (
                      recentUsers.map((u) => (
                        <tr key={u._id}>
                          <td>
                            <div className="d-flex align-items-center">
                              <img src={avatar(`${u.firstname || ''} ${u.lastname || ''}`.trim() || u.email, u._id)} alt="" className="avatar-sm rounded-circle me-2" />
                              <div>
                                <h6 className="fs-base mb-0">{`${u.firstname || ''} ${u.lastname || ''}`.trim() || '—'}</h6>
                                <span className="text-muted fs-12">{u.email}</span>
                              </div>
                            </div>
                          </td>
                          <td><span className="text-muted">{u.email}</span></td>
                          <td><span className="badge badge-soft-secondary">{u.role || 'USER'}</span></td>
                          <td>
                            <span className={u.active !== false ? 'text-success' : 'text-danger'}>
                              {u.active !== false ? 'Active' : 'Disabled'}
                            </span>
                          </td>
                          <td>
                            <Link to="/dashboard/users" className="btn btn-sm btn-default btn-icon" title="View">
                              <i className="ti ti-arrow-right" />
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          <div className="col-xxl-6">
            <div className="card">
              <div className="card-header border-light justify-content-between d-flex align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0 text-dark">Recent support tickets</h4>
                <Link to="/dashboard/support" className="btn btn-sm btn-soft-primary">View all</Link>
              </div>
              <div className="bg-light bg-opacity-25 p-2 text-center border-bottom border-dashed">
                <p className="m-0 text-dark"><b>{recentTickets.length}</b> recent tickets</p>
              </div>
              <div className="table-responsive">
                <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0" aria-label="Recent support tickets">
                  <thead>
                    <tr>
                      <th scope="col">Subject</th>
                      <th scope="col">Requester</th>
                      <th scope="col">Status</th>
                      <th scope="col">Date</th>
                      <th scope="col" style={{ width: 30 }} aria-hidden="true"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentTickets.length === 0 ? (
                      <tr>
                        <td colSpan="5" className="text-center text-muted py-4">No tickets</td>
                      </tr>
                    ) : (
                      recentTickets.map((t) => (
                        <tr key={t._id}>
                          <td>
                            <h6 className="fs-base mb-0 text-body">{t.subject}</h6>
                            {t.contactEmail && (
                              <span className="text-muted fs-12">{t.contactEmail}</span>
                            )}
                          </td>
                          <td>{t.createdByName || '—'}</td>
                          <td>
                            <span className={`badge ${statusTicketBadge(t.status)}`}>{t.status}</span>
                          </td>
                          <td><span className="text-muted fs-12">{formatDate(t.updatedAt || t.createdAt)}</span></td>
                          <td>
                            <Link to={`/dashboard/support/${t._id}`} className="btn btn-sm btn-success">
                              View
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="footer">
        <div className="container-fluid">
          <div className="row">
            <div className="col-md-6 text-center text-md-start">
              © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">League of Codes</span>
            </div>
            <div className="col-md-6">
              <div className="text-md-end d-none d-md-block">
                <Link to="/">Back to home</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
