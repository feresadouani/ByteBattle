import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

function fmt(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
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
      setError(err.response?.data?.message || 'Impossible de charger les dépôts');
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
    <div className="content-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center flex-wrap gap-2">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Dépôts GitHub du hackathon</h4>
            {hackathonTitle && (
              <p className="text-muted mb-0 mt-1">{hackathonTitle}</p>
            )}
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
              <li className="breadcrumb-item active">Dépôts</li>
            </ol>
          </div>
        </div>

        <Link to="/dashboard/hackathons" className="btn btn-sm btn-outline-secondary mb-3">
          ← Retour aux hackathons
        </Link>

        {error && <div className="alert alert-danger">{error}</div>}

        <div className="card">
          <div className="card-header border-light">
            <h4 className="card-title mb-0">Liens des dépôts soumis</h4>
          </div>
          <div className="table-responsive">
            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Chargement</span>
                </div>
              </div>
            ) : submissions.length === 0 ? (
              <div className="text-center py-5 text-muted">
                Aucune soumission Project Review pour ce hackathon.
              </div>
            ) : (
              <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                <thead>
                  <tr>
                    <th className="text-start">Dépôt GitHub</th>
                    <th>Statut</th>
                    <th>Email</th>
                    <th>Participation</th>
                    <th>Créé le</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {submissions.map((s) => (
                    <tr key={s.id}>
                      <td className="text-start">
                        <a href={s.repoUrl} target="_blank" rel="noreferrer">
                          {s.repoUrl}
                        </a>
                      </td>
                      <td>
                        <span
                          className={`badge ${s.status === 'FINALIZED' ? 'bg-success' : 'bg-warning text-dark'}`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="small">{s.createdByEmail || '—'}</td>
                      <td className="small">
                        {s.submissionType === 'GROUP'
                          ? `Groupe${s.groupMemberCount != null ? ` (${s.groupMemberCount})` : ''}`
                          : 'Individuel'}
                        {s.participantCount != null && (
                          <div className="text-muted">Participants : {s.participantCount}</div>
                        )}
                      </td>
                      <td className="small">{fmt(s.createdAt)}</td>
                      <td>
                        <Link
                          to={`/dashboard/project-reviews/${s.id}`}
                          className="btn btn-sm btn-primary"
                        >
                          Détail review
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
