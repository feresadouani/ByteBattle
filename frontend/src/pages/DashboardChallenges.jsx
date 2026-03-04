import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import AdminChallengeForm from '../components/AdminChallengeForm';

import { API_BASE_URL } from '../config/api';
const API = API_BASE_URL;

const getDifficultyBadge = (difficulty) => {
  const badges = {
    EASY: 'badge-soft-success',
    MEDIUM: 'badge-soft-warning',
    HARD: 'badge-soft-danger',
  };
  return badges[difficulty] || 'badge-soft-secondary';
};

const getDifficultyLabel = (difficulty) => {
  const labels = {
    EASY: 'Easy',
    MEDIUM: 'Medium',
    HARD: 'Hard',
  };
  return labels[difficulty] || difficulty;
};

export default function DashboardChallenges() {
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [showForm, setShowForm] = useState(false);

  const fetchChallenges = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/challenges`, { withCredentials: true });
      setChallenges(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load challenges');
      setChallenges([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChallenges(true);
  }, [fetchChallenges]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  const filteredChallenges = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return challenges;
    return challenges.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.aim || '').toLowerCase().includes(q) ||
        (c.difficulty || '').toLowerCase().includes(q) ||
        (c.language || '').toLowerCase().includes(q),
    );
  }, [challenges, search]);

  const totalPages = Math.ceil(filteredChallenges.length / rowsPerPage) || 1;
  const start = (currentPage - 1) * rowsPerPage;
  const paginatedChallenges = filteredChallenges.slice(start, start + rowsPerPage);

  return (
    <div className="content-page" role="region" aria-label="Challenges management">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h1 className="page-main-title m-0 fs-4">Challenges</h1>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Challenges</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="row row-cols-xxl-2 row-cols-md-2 row-cols-1 g-3 mb-3">
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Total Challenges</h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-primary-subtle text-primary rounded-circle fs-22">
                          <i className="ti ti-code" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">{challenges.length}</h3>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <button
                      type="button"
                      className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2"
                      onClick={() => setShowForm(true)}
                    >
                      <i className="ti ti-plus" />
                      Create Challenge
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header border-light justify-content-between">
                <h4 className="card-title">Challenges List</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Search challenge..."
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
                    <option value={5}>5 rows</option>
                    <option value={10}>10 rows</option>
                    <option value={15}>15 rows</option>
                    <option value={20}>20 rows</option>
                    <option value={50}>50 rows</option>
                  </select>
                </div>
              </div>
              <div className="bg-light bg-opacity-25 p-2 text-center border-bottom border-dashed">
                <p className="m-0">
                  <b>{filteredChallenges.length}</b> challenge{filteredChallenges.length !== 1 ? 's' : ''} found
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
                  <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                    <thead>
                      <tr>
                        <th>Name</th>
                        <th>Difficulty</th>
                        <th>Aim</th>
                        <th>Language</th>
                        <th>Duration</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedChallenges.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center text-muted py-4">
                            No challenges found
                          </td>
                        </tr>
                      ) : (
                        paginatedChallenges.map((challenge) => (
                          <tr key={challenge._id}>
                            <td>
                              <span className="text-muted fs-12">Name</span>
                              <h5 className="fs-base mb-0">{challenge.name || '—'}</h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Difficulty</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                <span className={`badge ${getDifficultyBadge(challenge.difficulty)}`}>
                                  {getDifficultyLabel(challenge.difficulty)}
                                </span>
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Aim</span>
                              <h5 className="fs-base mb-0 fw-normal">{challenge.aim || '—'}</h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Language</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                <span className="badge badge-soft-info">{challenge.language || '—'}</span>
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Duration</span>
                              <h5 className="fs-base mb-0 fw-normal">{challenge.timeLimit || 30} min</h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Created</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                {challenge.createdAt
                                  ? new Date(challenge.createdAt).toLocaleDateString('en-US', {
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                    })
                                  : '—'}
                              </h5>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
              {!loading && !error && filteredChallenges.length > 0 && (
                <div className="card-footer border-0">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="text-muted">
                      Showing <span className="fw-semibold">{start + 1}</span> to{' '}
                      <span className="fw-semibold">{Math.min(start + rowsPerPage, filteredChallenges.length)}</span> of{' '}
                      <span className="fw-semibold">{filteredChallenges.length}</span> entries
                    </div>
                    <nav>
                      <ul className="pagination pagination-sm pagination-boxed mb-0 justify-content-center">
                        <li className={`page-item ${currentPage <= 1 ? 'disabled' : ''}`}>
                          <a
                            href="#"
                            className="page-link"
                            onClick={(e) => { e.preventDefault(); if (currentPage > 1) setCurrentPage((p) => p - 1); }}
                          >
                            <i className="ti ti-chevron-left" />
                          </a>
                        </li>
                        {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                          let p = i + 1;
                          if (totalPages > 7) {
                            const half = Math.floor(7 / 2);
                            const startPage = Math.max(1, Math.min(currentPage - half, totalPages - 6));
                            p = startPage + i;
                          }
                          return (
                            <li key={p} className={`page-item ${currentPage === p ? 'active' : ''}`}>
                              <a href="#" className="page-link" onClick={(e) => { e.preventDefault(); setCurrentPage(p); }}>{p}</a>
                            </li>
                          );
                        })}
                        <li className={`page-item ${currentPage >= totalPages ? 'disabled' : ''}`}>
                          <a
                            href="#"
                            className="page-link"
                            onClick={(e) => { e.preventDefault(); if (currentPage < totalPages) setCurrentPage((p) => p + 1); }}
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
              © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">Challenges</span>
            </div>
            <div className="col-md-6">
              <div className="text-md-end d-none d-md-block">
                <Link to="/">Back to Site</Link>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {showForm && (
        <AdminChallengeForm
          onClose={() => setShowForm(false)}
          onSuccess={async () => {
            setShowForm(false);
            await fetchChallenges(false);
          }}
        />
      )}
    </div>
  );
}
