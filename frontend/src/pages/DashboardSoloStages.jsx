import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import AdminSoloStageForm from '../components/AdminSoloStageForm';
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

const formatDate = (iso) => {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function DashboardSoloStages() {
  const [stages, setStages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [showForm, setShowForm] = useState(false);

  const fetchStages = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Admin sees status based on their own progress, but can still create/manage stages.
      const { data } = await axios.get(`${API}/solo/stages`, {
        params: { language: 'ALL' },
        withCredentials: true,
      });
      setStages(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load solo stages');
      setStages([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStages();
  }, [fetchStages]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  const filteredStages = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return stages;
    return stages.filter((s) => {
      return (
        (s.title || '').toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q) ||
        (s.difficulty || '').toLowerCase().includes(q) ||
        (s.language || '').toLowerCase().includes(q)
      );
    });
  }, [stages, search]);

  return (
    <div className="content-page" role="region" aria-label="Solo stages management">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h1 className="page-main-title m-0 fs-4">Solo Stages</h1>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item">
                <Link to="/">League of Codes</Link>
              </li>
              <li className="breadcrumb-item">
                <Link to="/dashboard">Dashboard</Link>
              </li>
              <li className="breadcrumb-item active">Solo Stages</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="row row-cols-xxl-2 row-cols-md-2 row-cols-1 g-3 mb-3">
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Total Stages</h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-primary-subtle text-primary rounded-circle fs-22">
                          <i className="ti ti-trophy" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">{stages.length}</h3>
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
                      Create Stage
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header border-light justify-content-between">
                <h4 className="card-title">Stages List</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Search stage..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                    <i className="ti ti-search app-search-icon text-muted" />
                  </div>
                </div>
              </div>

              <div className="bg-light bg-opacity-25 p-2 text-center border-bottom border-dashed">
                <p className="m-0">
                  <b>{filteredStages.length}</b> stage{filteredStages.length !== 1 ? 's' : ''} found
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
                        <th>Order</th>
                        <th>Title</th>
                        <th>Difficulty</th>
                        <th>Language</th>
                        <th>Timer</th>
                        <th>Status</th>
                        <th>Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredStages.length === 0 ? (
                        <tr>
                          <td colSpan={7} className="text-center text-muted py-4">
                            No stages found
                          </td>
                        </tr>
                      ) : (
                        filteredStages.map((s) => (
                          <tr key={s._id}>
                            <td>
                              <span className="text-muted fs-12">#{s.orderIndex}</span>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Title</span>
                              <h5 className="fs-base mb-0">{s.title || '—'}</h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Difficulty</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                <span className={`badge ${getDifficultyBadge(s.difficulty)}`}>
                                  {s.difficulty || '—'}
                                </span>
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Language</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                <span className="badge badge-soft-info">{s.language || '—'}</span>
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Timer</span>
                              <h5 className="fs-base mb-0 fw-normal">{s.timeLimit || 30} min</h5>
                            </td>
                            <td>
                              <span className="badge badge-soft-secondary">{s.status || '—'}</span>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Created</span>
                              <h5 className="fs-base mb-0 fw-normal">{formatDate(s.createdAt)}</h5>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>

        <footer className="footer">
          <div className="container-fluid">
            <div className="row">
              <div className="col-md-6 text-center text-md-start">
                © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">Solo Stages</span>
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
          <AdminSoloStageForm
            onClose={() => setShowForm(false)}
            onSuccess={async () => {
              setShowForm(false);
              await fetchStages();
            }}
          />
        )}
      </div>
    </div>
  );
}

