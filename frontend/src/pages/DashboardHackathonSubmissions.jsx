import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';
import './DashboardHackathons.css';

const API = API_BASE_URL;

function fmt(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'medium' });
  } catch {
    return iso;
  }
}

export default function DashboardHackathonSubmissions() {
  const { hackathonId } = useParams();
  const [hackathonTitle, setHackathonTitle] = useState('');
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!hackathonId) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(
        `${API}/project-reviews/admin/hackathon/${hackathonId}/submissions`,
        { withCredentials: true },
      );
      setHackathonTitle(data.hackathonTitle || '');
      setSubmissions(Array.isArray(data.submissions) ? data.submissions : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load submissions');
      setHackathonTitle('');
      setSubmissions([]);
    } finally {
      setLoading(false);
    }
  }, [hackathonId]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  return (
    <div className="content-page hackathons-admin-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center flex-wrap gap-2">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">GitHub links — Project reviews</h4>
            {hackathonTitle && <p className="text-muted mb-0 mt-1">{hackathonTitle}</p>}
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item">
                <Link to="/">League of Codes</Link>
              </li>
              <li className="breadcrumb-item">
                <Link to="/dashboard">Dashboard</Link>
              </li>
              <li className="breadcrumb-item">
                <Link to="/dashboard/hackathons">Hackathons</Link>
              </li>
              <li className="breadcrumb-item active">Repositories</li>
            </ol>
          </div>
        </div>

        <Link to="/dashboard/hackathons" className="btn btn-sm btn-outline-secondary mb-3">
          ← Back to hackathons
        </Link>

        {error && <div className="alert alert-danger">{error}</div>}

        <div className="card border-0 shadow-sm">
          <div className="card-body">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading</span>
                </div>
              </div>
            ) : submissions.length === 0 ? (
              <div className="text-center py-5 text-muted">
                No project review submissions for this hackathon.
              </div>
            ) : (
              <div className="submission-cards-grid submission-cards-grid--page">
                {submissions.map((s) => (
                  <div key={s.id} className="submission-card border rounded p-3 h-100">
                    <div className="d-flex justify-content-between align-items-start gap-2 mb-2">
                      <span
                        className={`badge ${
                          s.status === 'FINALIZED' ? 'bg-success' : 'bg-warning text-dark'
                        }`}
                      >
                        {s.status}
                      </span>
                      <span className="small text-muted">{fmt(s.createdAt)}</span>
                    </div>
                    <div className="small text-muted mb-1">GitHub repository</div>
                    <a href={s.repoUrl} target="_blank" rel="noreferrer" className="repo-link d-block mb-2 fw-medium">
                      {s.repoUrl}
                    </a>
                    <div className="small mb-1">
                      <strong>Email:</strong> {s.createdByEmail || '—'}
                    </div>
                    <div className="small mb-3">
                      <strong>Participation:</strong>{' '}
                      {s.submissionType === 'GROUP'
                        ? `Group${s.groupMemberCount != null ? ` (${s.groupMemberCount})` : ''}`
                        : 'Individual'}
                      {s.participantCount != null && (
                        <span className="text-muted"> — Participants: {s.participantCount}</span>
                      )}
                    </div>
                    <Link to={`/dashboard/project-reviews/${s.id}`} className="btn btn-sm btn-primary">
                      Review detail
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
