import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './DashboardUsers.css';

import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

const fmt = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
};

export default function DashboardProjectReviews() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const fetchReviews = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/project-reviews/admin/submissions`, { withCredentials: true });
      setReviews(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load project reviews');
      setReviews([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews(true);
  }, [fetchReviews]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return reviews;
    return reviews.filter((r) =>
      String(r.repoUrl || '').toLowerCase().includes(q) ||
      String(r.status || '').toLowerCase().includes(q) ||
      String(r.createdByEmail || r.createdById || '').toLowerCase().includes(q)
    );
  }, [reviews, search]);

  const totalPages = Math.ceil(filtered.length / rowsPerPage) || 1;
  const start = (currentPage - 1) * rowsPerPage;
  const pageRows = filtered.slice(start, start + rowsPerPage);

  const statusBadgeClass = (status) => (status === 'FINALIZED' ? 'bg-success' : 'bg-warning text-dark');
  const deleteSubmission = async (id) => {
    const ok = window.confirm('Delete this submission permanently?');
    if (!ok) return;

    setError(null);
    try {
      await axios.delete(`${API}/project-reviews/admin/submissions/${id}`, { withCredentials: true });
      setReviews((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete submission');
    }
  };

  return (
    <div className="content-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Project Reviews</h4>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Project Reviews</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="card">
              <div className="card-header border-light d-flex align-items-center justify-content-between flex-wrap gap-2">
                <h4 className="card-title mb-0">Submitted Repositories</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Search submissions..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setCurrentPage(1);
                      }}
                    />
                    <i className="ti ti-search app-search-icon text-muted" />
                  </div>
                  <select
                    className="form-select"
                    value={rowsPerPage}
                    onChange={(e) => {
                      setRowsPerPage(Number(e.target.value) || 10);
                      setCurrentPage(1);
                    }}
                    style={{ width: 140 }}
                  >
                    <option value={5}>5 rows</option>
                    <option value={10}>10 rows</option>
                    <option value={15}>15 rows</option>
                    <option value={20}>20 rows</option>
                  </select>
                </div>
              </div>

              <div className="card-body">
                {error && <div className="alert alert-danger">{error}</div>}

                {loading ? (
                  <div className="text-muted">Loading...</div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                      <thead>
                        <tr>
                          <th>Repository</th>
                          <th>Submitted By</th>
                          <th>Status</th>
                          <th>Created</th>
                          <th>Updated</th>
                          <th style={{ width: 180 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {pageRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center text-muted py-4">
                              No submissions found
                            </td>
                          </tr>
                        ) : (
                          pageRows.map((r) => (
                            <tr key={r.id}>
                              <td>
                                <a href={r.repoUrl} target="_blank" rel="noreferrer" className="fw-semibold">
                                  {r.repoUrl}
                                </a>
                              </td>
                              <td>{r.createdByEmail || r.createdById || '—'}</td>
                              <td>
                                <span className={`badge ${statusBadgeClass(r.status)}`}>{r.status}</span>
                              </td>
                              <td>{fmt(r.createdAt)}</td>
                              <td>{fmt(r.updatedAt)}</td>
                              <td className="text-end" style={{ whiteSpace: 'nowrap' }}>
                                <Link to={`/dashboard/project-reviews/${r.id}`} className="btn btn-sm btn-primary me-2">
                                  Open
                                </Link>
                                <button
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => deleteSubmission(r.id)}
                                >
                                  Delete
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {!loading && totalPages > 1 && (
                <div className="card-footer border-0">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="text-muted">
                      Showing <span className="fw-semibold">{start + 1}</span> to{' '}
                      <span className="fw-semibold">{Math.min(start + rowsPerPage, filtered.length)}</span> of{' '}
                      <span className="fw-semibold">{filtered.length}</span>
                    </div>
                    <div>
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </button>
                      <button
                        className="btn btn-sm btn-outline-secondary ms-2"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next
                      </button>
                    </div>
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
              © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">Project Reviews</span>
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
