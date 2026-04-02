import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './DashboardUsers.css';

import { API_BASE_URL } from '../config/api';
const API = API_BASE_URL;

export default function DashboardBadges() {
  const [badges, setBadges] = useState([]);
  const [usersStats, setUsersStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchBadges = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [badgesRes, usersStatsRes] = await Promise.all([
        axios.get(`${API}/badges`, { withCredentials: true }),
        axios.get(`${API}/badges/users-stats`, { withCredentials: true }),
      ]);

      setBadges(Array.isArray(badgesRes.data) ? badgesRes.data : []);
      setUsersStats(Array.isArray(usersStatsRes.data) ? usersStatsRes.data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load badges');
      setBadges([]);
      setUsersStats([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const usersWithBadges = usersStats.filter((u) => (u.badgesCount || 0) > 0).length;
  const totalEarnedBadges = usersStats.reduce((sum, u) => sum + (u.badgesCount || 0), 0);

  useEffect(() => {
    fetchBadges();
  }, [fetchBadges]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  return (
    <div className="content-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Badges</h4>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Badges</li>
            </ol>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">{error}</div>
        )}

        <div className="row">
          <div className="col-12">
            <div className="row g-3 mb-3">
              <div className="col-md-4">
                <div className="card h-100">
                  <div className="card-body">
                    <p className="text-muted mb-1">Users tracked</p>
                    <h3 className="mb-0">{usersStats.length}</h3>
                  </div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="card h-100">
                  <div className="card-body">
                    <p className="text-muted mb-1">Users with badges</p>
                    <h3 className="mb-0">{usersWithBadges}</h3>
                  </div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="card h-100">
                  <div className="card-body">
                    <p className="text-muted mb-1">Total badges earned</p>
                    <h3 className="mb-0">{totalEarnedBadges}</h3>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="col-12">
            <div className="card">
              <div className="card-header border-light justify-content-between d-flex align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0">All badge definitions</h4>
              </div>
              <div className="table-responsive">
                {loading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : badges.length === 0 ? (
                  <div className="text-center py-5 text-muted">No badges found.</div>
                ) : (
                  <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                    <thead>
                      <tr>
                        <th>Badge</th>
                        <th>Key</th>
                        <th>Name</th>
                        <th>Description</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {badges.map((b, index) => (
                        <tr key={b._id?.toString?.() || b.key || `badge-${index}`}>
                          <td>
                            {b.imagePath ? (
                              <img
                                src={`${API}${b.imagePath}`}
                                alt={b.name || b.key}
                                style={{ width: 36, height: 36, objectFit: 'contain' }}
                                loading="lazy"
                              />
                            ) : (
                              <span className="text-muted">—</span>
                            )}
                          </td>
                          <td><code>{b.key}</code></td>
                          <td>{b.name}</td>
                          <td className="text-muted" style={{ maxWidth: 520, whiteSpace: 'normal' }}>
                            {b.description || '—'}
                          </td>
                          <td className="text-muted">
                            {b.createdAt ? new Date(b.createdAt).toLocaleString() : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="card mt-3">
              <div className="card-header border-light justify-content-between d-flex align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0">Users and earned badges</h4>
              </div>
              <div className="table-responsive">
                {loading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : usersStats.length === 0 ? (
                  <div className="text-center py-5 text-muted">No users found.</div>
                ) : (
                  <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                    <thead>
                      <tr>
                        <th>User</th>
                        <th>Email</th>
                        <th>Badge count</th>
                        <th>Badges</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usersStats.map((user) => {
                        const fullName = `${user.firstname || ''} ${user.lastname || ''}`.trim() || 'Unknown user';

                        return (
                          <tr key={user.userId || user.email || fullName}>
                            <td>{fullName}</td>
                            <td className="text-muted">{user.email || '—'}</td>
                            <td>
                              <span className="badge badge-soft-primary">{user.badgesCount || 0}</span>
                            </td>
                            <td style={{ maxWidth: 600, whiteSpace: 'normal' }}>
                              {!Array.isArray(user.badges) || user.badges.length === 0 ? (
                                <span className="text-muted">No badges yet</span>
                              ) : (
                                <div className="d-flex flex-wrap gap-2">
                                  {user.badges.map((badge) => (
                                    <span
                                      key={`${user.userId || user.email}-${badge.key}-${badge.earnedAt}`}
                                      className="badge badge-soft-secondary"
                                      title={badge.key}
                                    >
                                      {badge.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>

            <div className="mt-4 text-muted" style={{ fontSize: 12 }}>
              © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">Badges</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
