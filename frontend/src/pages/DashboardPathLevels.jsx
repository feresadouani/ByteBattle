import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

export default function DashboardPathLevels() {
  const [languages, setLanguages] = useState([]);
  const [selectedLang, setSelectedLang] = useState('');
  const [levels, setLevels] = useState([]);
  const [loadingLang, setLoadingLang] = useState(true);
  const [loadingLevels, setLoadingLevels] = useState(false);
  const [error, setError] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ language: '', order: 1, code: '', expectedAnswersText: '' });
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const fetchLanguages = useCallback(async () => {
    setLoadingLang(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/languages`, { withCredentials: true });
      setLanguages(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load languages');
      setLanguages([]);
    } finally {
      setLoadingLang(false);
    }
  }, []);

  const fetchLevels = useCallback(async () => {
    if (!selectedLang) {
      setLevels([]);
      return;
    }
    setLoadingLevels(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/path-levels?language=${encodeURIComponent(selectedLang)}`, {
        withCredentials: true,
      });
      setLevels(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load levels');
      setLevels([]);
    } finally {
      setLoadingLevels(false);
    }
  }, [selectedLang]);

  useEffect(() => {
    fetchLanguages();
  }, []);

  useEffect(() => {
    fetchLevels();
  }, [fetchLevels]);

  useEffect(() => {
    if (loadingLang || loadingLevels) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loadingLang, loadingLevels]);

  const openAddForm = () => {
    setForm({
      language: selectedLang || (languages[0]?.name || ''),
      order: levels.length + 1,
      code: '// Utilisez ___ pour chaque trou à compléter\n',
      expectedAnswersText: '',
    });
    setSubmitError(null);
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmitLoading(true);
    const expectedAnswers = form.expectedAnswersText
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (expectedAnswers.length === 0) {
      setSubmitError('Indiquez au moins une réponse attendue (une par ligne ou séparées par des virgules).');
      setSubmitLoading(false);
      return;
    }
    try {
      await axios.post(
        `${API}/path-levels`,
        {
          language: form.language.trim(),
          order: Number(form.order) || 1,
          code: form.code.trim(),
          expectedAnswers,
        },
        { withCredentials: true },
      );
      setShowForm(false);
      await fetchLevels();
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Erreur lors de l’ajout');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer ce niveau ?')) return;
    setDeletingId(id);
    try {
      await axios.delete(`${API}/path-levels/${id}`, { withCredentials: true });
      await fetchLevels();
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la suppression');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="content-page" role="region" aria-label="Path levels">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h1 className="page-main-title m-0 fs-4">Niveaux du parcours (Compléter le code)</h1>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Niveaux parcours</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="card mb-3">
              <div className="card-body">
                <label className="form-label me-2">Langage</label>
                <select
                  className="form-select d-inline-block w-auto"
                  value={selectedLang}
                  onChange={(e) => setSelectedLang(e.target.value)}
                >
                  <option value="">— Choisir —</option>
                  {languages.map((l) => (
                    <option key={l._id} value={l.name || l._id}>
                      {l.displayName || l.name} {l.version ? `(${l.version})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {error && (
              <div className="alert alert-danger" role="alert">
                {error}
              </div>
            )}

            <div className="card">
              <div className="card-header border-light justify-content-between d-flex align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0">Niveaux pour ce langage</h4>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={openAddForm}
                  disabled={!selectedLang}
                >
                  <i className="ti ti-plus me-1" />
                  Ajouter un niveau
                </button>
              </div>
              <div className="table-responsive">
                {loadingLevels ? (
                  <div className="text-center py-5">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : !selectedLang ? (
                  <div className="text-center py-5 text-muted">
                    Sélectionnez un langage ci-dessus.
                  </div>
                ) : levels.length === 0 ? (
                  <div className="text-center py-5 text-muted">
                    Aucun niveau. Cliquez sur « Ajouter un niveau » pour en créer.
                  </div>
                ) : (
                  <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                    <thead>
                      <tr>
                        <th>Ordre</th>
                        <th>Code (extrait)</th>
                        <th>Réponses attendues</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {levels.map((level) => {
                        const answers = level.expectedAnswers?.length
                          ? level.expectedAnswers
                          : level.expectedAnswer != null
                            ? [level.expectedAnswer]
                            : [];
                        return (
                        <tr key={level._id}>
                          <td><strong>{level.order}</strong></td>
                          <td>
                            <code className="text-break" style={{ fontSize: '0.85rem', maxWidth: 320 }}>
                              {(level.code || '').slice(0, 80)}
                              {(level.code || '').length > 80 ? '…' : ''}
                            </code>
                          </td>
                          <td>
                            <span className="text-muted me-1">{answers.length} réponse{answers.length !== 1 ? 's' : ''}</span>
                            {answers.length > 0 && (
                              <code className="d-block text-break" style={{ fontSize: '0.8rem' }}>
                                {answers.slice(0, 3).join(', ')}
                                {answers.length > 3 ? ` … +${answers.length - 3}` : ''}
                              </code>
                            )}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              onClick={() => handleDelete(level._id)}
                              disabled={deletingId === level._id}
                            >
                              {deletingId === level._id ? '…' : 'Supprimer'}
                            </button>
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <footer className="footer">
        <div className="container-fluid">
          <div className="row">
            <div className="col-md-6 text-center text-md-start">
              © {new Date().getFullYear()} Dashboard · Niveaux parcours
            </div>
            <div className="col-md-6 text-md-end d-none d-md-block">
              <Link to="/">Back to Site</Link>
            </div>
          </div>
        </div>
      </footer>

      {showForm && (
        <div className="modal show d-block" style={{ background: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">Ajouter un niveau</h5>
                <button type="button" className="btn-close" onClick={() => setShowForm(false)} aria-label="Fermer" />
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body">
                  {submitError && (
                    <div className="alert alert-danger" role="alert">{submitError}</div>
                  )}
                  <div className="mb-3">
                    <label className="form-label">Langage</label>
                    <select
                      className="form-select"
                      value={form.language}
                      onChange={(e) => setForm((f) => ({ ...f, language: e.target.value }))}
                      required
                    >
                      <option value="">— Choisir —</option>
                      {languages.map((l) => (
                        <option key={l._id} value={l.name || l._id}>
                          {l.displayName || l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Ordre (numéro du niveau)</label>
                    <input
                      type="number"
                      min={1}
                      className="form-control"
                      value={form.order}
                      onChange={(e) => setForm((f) => ({ ...f, order: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Code (utilisez ___ pour le trou à compléter)</label>
                    <textarea
                      className="form-control font-monospace"
                      rows={6}
                      value={form.code}
                      onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                      placeholder="function sum(a, b) {\n  return a ___ b;\n}"
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">
                      Réponses attendues (une par ligne ou séparées par des virgules — une par trou ___)
                    </label>
                    <textarea
                      className="form-control font-monospace"
                      rows={4}
                      value={form.expectedAnswersText}
                      onChange={(e) => setForm((f) => ({ ...f, expectedAnswersText: e.target.value }))}
                      placeholder="+\nlength\nfilter"
                    />
                    <small className="text-muted">Plusieurs lignes = plusieurs réponses dans l’ordre des ___</small>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>
                    Annuler
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                    {submitLoading ? 'Enregistrement…' : 'Ajouter le niveau'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
