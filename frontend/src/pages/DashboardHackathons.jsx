import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

function toDatetimeLocalValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Prochaine minute pleine (évite qu’un “maintenant” arrondi à la minute soit rejeté par le serveur). */
function minStartDatetimeLocal() {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  return toDatetimeLocalValue(d.toISOString());
}

export default function DashboardHackathons() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [startsAt, setStartsAt] = useState('');
  const [endsAt, setEndsAt] = useState('');
  const [published, setPublished] = useState(true);
  /** @type {'INDIVIDUAL_ONLY' | 'GROUP_ONLY'} */
  const [participationKind, setParticipationKind] = useState('INDIVIDUAL_ONLY');
  const [groupMemberCount, setGroupMemberCount] = useState('');

  const fetchList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/hackathons/admin/list`, {
        withCredentials: true,
      });
      setItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de charger les hackathons');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchList();
  }, [fetchList]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    const start = new Date();
    start.setSeconds(0, 0);
    start.setMinutes(start.getMinutes() + 1);
    const end = new Date(start.getTime() + 3 * 24 * 60 * 60 * 1000);
    setStartsAt(toDatetimeLocalValue(start.toISOString()));
    setEndsAt(toDatetimeLocalValue(end.toISOString()));
    setPublished(true);
    setParticipationKind('INDIVIDUAL_ONLY');
    setGroupMemberCount('');
  };

  useEffect(() => {
    resetForm();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const startMs = new Date(startsAt).getTime();
    if (Number.isNaN(startMs) || startMs < Date.now()) {
      setError('La date de début ne peut pas être dans le passé.');
      setSaving(false);
      return;
    }
    try {
      const body = {
        title: title.trim(),
        description: description.trim(),
        startsAt: new Date(startsAt).toISOString(),
        endsAt: new Date(endsAt).toISOString(),
        published,
        participationKind,
      };
      if (participationKind === 'GROUP_ONLY') {
        body.groupMemberCount = parseInt(String(groupMemberCount), 10);
      }

      await axios.post(`${API}/hackathons`, body, { withCredentials: true });
      resetForm();
      await fetchList();
    } catch (err) {
      setError(err.response?.data?.message || 'Création impossible');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer ce hackathon ?')) return;
    try {
      await axios.delete(`${API}/hackathons/${id}`, { withCredentials: true });
      await fetchList();
    } catch (err) {
      setError(err.response?.data?.message || 'Suppression impossible');
    }
  };

  const togglePublished = async (row) => {
    try {
      await axios.patch(
        `${API}/hackathons/${row.id}`,
        { published: !row.published },
        { withCredentials: true },
      );
      await fetchList();
    } catch (err) {
      setError(err.response?.data?.message || 'Mise à jour impossible');
    }
  };

  return (
    <div className="content-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Hackathons</h4>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item">
                <Link to="/">League of Codes</Link>
              </li>
              <li className="breadcrumb-item">
                <Link to="/dashboard">Dashboard</Link>
              </li>
              <li className="breadcrumb-item active">Hackathons</li>
            </ol>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger" role="alert">
            {error}
          </div>
        )}

        <div className="row">
          <div className="col-lg-5 mb-4">
            <div className="card">
              <div className="card-header border-light">
                <h4 className="card-title mb-0">Publier un hackathon</h4>
              </div>
              <div className="card-body">
                <p className="text-muted small">
                  Rédigez le projet complet à réaliser. Les participants soumettront le dépôt
                  GitHub sur la page Project Review pendant la dernière heure avant la date de
                  fin.
                </p>
                <form onSubmit={handleCreate}>
                  <div className="mb-2">
                    <label className="form-label">Titre</label>
                    <input
                      className="form-control"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      required
                      maxLength={200}
                    />
                  </div>
                  <div className="mb-2">
                    <label className="form-label">Description / cahier des charges</label>
                    <textarea
                      className="form-control"
                      rows={8}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-2">
                    <label className="form-label">Date / heure de début</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={startsAt}
                      min={minStartDatetimeLocal()}
                      onChange={(e) => setStartsAt(e.target.value)}
                      required
                    />
                    <span className="form-text text-muted small">
                      Doit être ultérieure à maintenant.
                    </span>
                  </div>
                  <div className="mb-2">
                    <label className="form-label">Date / heure de fin</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={endsAt}
                      min={startsAt || minStartDatetimeLocal()}
                      onChange={(e) => setEndsAt(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-2">
                    <label className="form-label">Type de participation</label>
                    <select
                      className="form-control"
                      value={participationKind}
                      onChange={(e) => {
                        setParticipationKind(e.target.value);
                        if (e.target.value === 'INDIVIDUAL_ONLY') {
                          setGroupMemberCount('');
                        }
                      }}
                    >
                      <option value="INDIVIDUAL_ONLY">Individuel uniquement</option>
                      <option value="GROUP_ONLY">Groupe uniquement</option>
                    </select>
                  </div>
                  {participationKind === 'GROUP_ONLY' && (
                    <div className="mb-2">
                      <label className="form-label">
                        Nombre de membres dans le groupe
                        <span className="text-danger"> *</span>
                      </label>
                      <input
                        type="number"
                        className="form-control"
                        min={2}
                        max={50}
                        value={groupMemberCount}
                        onChange={(e) => setGroupMemberCount(e.target.value)}
                        required
                      />
                    </div>
                  )}
                  <div className="form-check mb-3">
                    <input
                      id="pub-hack"
                      type="checkbox"
                      className="form-check-input"
                      checked={published}
                      onChange={(e) => setPublished(e.target.checked)}
                    />
                    <label className="form-check-label" htmlFor="pub-hack">
                      Publié (visible sur /hackathons)
                    </label>
                  </div>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Enregistrement…' : 'Créer le hackathon'}
                  </button>
                </form>
              </div>
            </div>
          </div>

          <div className="col-lg-7">
            <div className="card">
              <div className="card-header border-light d-flex justify-content-between align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0">Hackathons existants</h4>
                <a href="/hackathons" className="btn btn-sm btn-outline-secondary" target="_blank" rel="noreferrer">
                  Voir côté public
                </a>
              </div>
              <div className="table-responsive">
                {loading ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading</span>
                    </div>
                  </div>
                ) : items.length === 0 ? (
                  <div className="text-center py-5 text-muted">Aucun hackathon.</div>
                ) : (
                  <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                    <thead>
                      <tr>
                        <th>Titre</th>
                        <th>Participation</th>
                        <th>Fin</th>
                        <th>Soumission</th>
                        <th>Public</th>
                        <th>Dépôts</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {items.map((row) => (
                        <tr key={row.id}>
                          <td className="text-start">
                            <strong>{row.title}</strong>
                            <div className="small text-muted text-truncate" style={{ maxWidth: 280 }}>
                              {row.description}
                            </div>
                          </td>
                          <td className="small">
                            {row.participationKind === 'INDIVIDUAL_ONLY' && 'Individuel'}
                            {row.participationKind === 'GROUP_ONLY' && (
                              <>
                                Groupe
                                {row.groupMemberCount != null ? ` (${row.groupMemberCount})` : ''}
                              </>
                            )}
                            {(!row.participationKind || row.participationKind === 'EITHER') &&
                              (row.groupMemberCount != null
                                ? `Indiv./groupe (${row.groupMemberCount})`
                                : 'Indiv. ou groupe')}
                          </td>
                          <td>{row.endsAt ? new Date(row.endsAt).toLocaleString() : '—'}</td>
                          <td>
                            {row.canSubmit ? (
                              <span className="badge bg-success">Ouverte</span>
                            ) : (
                              <span className="badge bg-secondary text-wrap">{row.reason || 'Fermée'}</span>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className={`btn btn-sm ${row.published ? 'btn-outline-warning' : 'btn-outline-success'}`}
                              onClick={() => togglePublished(row)}
                            >
                              {row.published ? 'Dépublier' : 'Publier'}
                            </button>
                          </td>
                          <td>
                            <Link
                              to={`/dashboard/hackathons/${row.id}/submissions`}
                              className="btn btn-sm btn-soft-primary"
                            >
                              Liens GitHub
                            </Link>
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDelete(row.id)}
                            >
                              Suppr.
                            </button>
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
      </div>
    </div>
  );
}
