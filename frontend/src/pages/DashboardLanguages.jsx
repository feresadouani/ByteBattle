import { useEffect, useState, useMemo, useCallback } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './DashboardUsers.css';

const API = 'http://localhost:3000';

export default function DashboardLanguages() {
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingLanguage, setEditingLanguage] = useState(null);
  const [languageForm, setLanguageForm] = useState({ name: '', displayName: '', version: '', isActive: true });
  const [submitError, setSubmitError] = useState(null);
  const [submitLoading, setSubmitLoading] = useState(false);

  const fetchLanguages = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/languages`, { withCredentials: true });
      setLanguages(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Impossible de charger les langages');
      setLanguages([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLanguages(true);
  }, [fetchLanguages]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  const filteredLanguages = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return languages;
    return languages.filter(
      (l) =>
        (l.name || '').toLowerCase().includes(q) ||
        (l.displayName || '').toLowerCase().includes(q) ||
        (l.version || '').toLowerCase().includes(q),
    );
  }, [languages, search]);

  const totalPages = Math.ceil(filteredLanguages.length / rowsPerPage) || 1;
  const start = (currentPage - 1) * rowsPerPage;
  const paginatedLanguages = filteredLanguages.slice(start, start + rowsPerPage);
  const activeCount = languages.filter((l) => l.isActive !== false).length;

  const openAddModal = useCallback(() => {
    setShowAddModal(true);
    setLanguageForm({ name: '', displayName: '', version: '', isActive: true });
    setSubmitError(null);
  }, []);

  const openEditModal = useCallback((language) => {
    setEditingLanguage(language);
    setLanguageForm({
      name: language.name || '',
      displayName: language.displayName || language.name || '',
      version: language.version || '',
      isActive: language.isActive !== false,
    });
    setSubmitError(null);
  }, []);

  const closeAddModal = useCallback(() => {
    setShowAddModal(false);
    setLanguageForm({ name: '', displayName: '', version: '', isActive: true });
    setSubmitError(null);
  }, []);

  const closeEditModal = useCallback(() => {
    setEditingLanguage(null);
    setLanguageForm({ name: '', displayName: '', version: '', isActive: true });
    setSubmitError(null);
  }, []);

  const handleAddLanguage = async (e) => {
    e.preventDefault();
    setSubmitLoading(true);
    setSubmitError(null);

    try {
      await axios.post(
        `${API}/languages`,
        {
          name: languageForm.name.trim(),
          displayName: languageForm.displayName.trim() || languageForm.name.trim(),
          version: languageForm.version.trim() || undefined,
          isActive: languageForm.isActive,
        },
        { withCredentials: true }
      );
      await fetchLanguages(false);
      closeAddModal();
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Erreur lors de l\'ajout du langage');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleUpdateLanguage = async (e) => {
    e.preventDefault();
    if (!editingLanguage) return;
    setSubmitLoading(true);
    setSubmitError(null);

    try {
      await axios.put(
        `${API}/languages/${editingLanguage._id}`,
        {
          name: languageForm.name.trim(),
          displayName: languageForm.displayName.trim() || languageForm.name.trim(),
          version: languageForm.version.trim() || undefined,
          isActive: languageForm.isActive,
        },
        { withCredentials: true }
      );
      await fetchLanguages(false);
      closeEditModal();
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Erreur lors de la mise à jour du langage');
    } finally {
      setSubmitLoading(false);
    }
  };

  const handleToggleActive = useCallback(async (language) => {
    try {
      await axios.patch(`${API}/languages/${language._id}/toggle-active`, {}, { withCredentials: true });
      await fetchLanguages(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la modification');
    }
  }, [fetchLanguages]);

  const handleDeleteLanguage = useCallback(async (language) => {
    if (!window.confirm(`Êtes-vous sûr de vouloir supprimer le langage "${language.displayName || language.name}" ?`)) {
      return;
    }
    try {
      await axios.delete(`${API}/languages/${language._id}`, { withCredentials: true });
      await fetchLanguages(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors de la suppression');
    }
  }, [fetchLanguages]);

  return (
    <div className="content-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Langages de programmation</h4>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Langages</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="row row-cols-xxl-4 row-cols-md-2 row-cols-1 g-3 mb-3">
              <div className="col">
                <div className="card">
                  <div className="card-body p-3">
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Total langages</h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-primary-subtle text-primary rounded-circle fs-22">
                          <i className="ti ti-code" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">{languages.length}</h3>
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
                          <i className="ti ti-check" />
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
                    <h5 className="text-muted fs-13 text-uppercase mb-2">Inactifs</h5>
                    <div className="d-flex align-items-center gap-2">
                      <span className="avatar-sm">
                        <span className="avatar-title bg-danger-subtle text-danger rounded-circle fs-22">
                          <i className="ti ti-x" />
                        </span>
                      </span>
                      <h3 className="mb-0 fw-bold">{languages.length - activeCount}</h3>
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
                      onClick={openAddModal}
                    >
                      <i className="ti ti-plus" />
                      Ajouter un langage
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header border-light justify-content-between">
                <h4 className="card-title">Liste des langages</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Rechercher un langage..."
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
                  <b>{activeCount}</b> langage{activeCount > 1 ? 's' : ''} actif{activeCount > 1 ? 's' : ''} sur <span className="fw-medium">{languages.length}</span>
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
                        <th>Nom</th>
                        <th>Nom d'affichage</th>
                        <th>Version</th>
                        <th>Statut</th>
                        <th>Créé le</th>
                        <th style={{ width: 120 }}>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedLanguages.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center text-muted py-4">
                            Aucun langage trouvé
                          </td>
                        </tr>
                      ) : (
                        paginatedLanguages.map((language) => (
                          <tr key={language._id}>
                            <td>
                              <span className="text-muted fs-12">Nom</span>
                              <h5 className="fs-base mb-0">{language.name || '—'}</h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Nom d'affichage</span>
                              <h5 className="fs-base mb-0 fw-normal">{language.displayName || language.name || '—'}</h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Version</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                {language.version ? (
                                  <span className="badge badge-soft-info">{language.version}</span>
                                ) : (
                                  '—'
                                )}
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Statut</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                {language.isActive !== false ? (
                                  <span className="badge badge-soft-success">
                                    <i className="ti ti-circle-filled fs-12 me-1" /> Actif
                                  </span>
                                ) : (
                                  <span className="badge badge-soft-danger">
                                    <i className="ti ti-circle-filled fs-12 me-1" /> Inactif
                                  </span>
                                )}
                              </h5>
                            </td>
                            <td>
                              <span className="text-muted fs-12">Créé le</span>
                              <h5 className="fs-base mb-0 fw-normal">
                                {language.createdAt
                                  ? new Date(language.createdAt).toLocaleDateString('fr-FR', {
                                      year: 'numeric',
                                      month: 'short',
                                      day: 'numeric',
                                    })
                                  : '—'}
                              </h5>
                            </td>
                            <td>
                              <div className="d-flex gap-1">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary btn-icon"
                                  onClick={() => openEditModal(language)}
                                  title="Modifier"
                                >
                                  <i className="ti ti-edit" />
                                </button>
                                <button
                                  type="button"
                                  className={`btn btn-sm btn-icon ${language.isActive !== false ? 'btn-warning' : 'btn-success'}`}
                                  onClick={() => handleToggleActive(language)}
                                  title={language.isActive !== false ? 'Désactiver' : 'Activer'}
                                >
                                  <i className={language.isActive !== false ? 'ti ti-eye-off' : 'ti ti-eye'} />
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-danger btn-icon"
                                  onClick={() => handleDeleteLanguage(language)}
                                  title="Supprimer"
                                >
                                  <i className="ti ti-trash" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
              {!loading && !error && filteredLanguages.length > 0 && (
                <div className="card-footer border-0">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="text-muted">
                      Affichage de <span className="fw-semibold">{start + 1}</span> à{' '}
                      <span className="fw-semibold">{Math.min(start + rowsPerPage, filteredLanguages.length)}</span> sur{' '}
                      <span className="fw-semibold">{filteredLanguages.length}</span> entrées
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

      {/* Modal Ajouter langage */}
      {showAddModal && (
        <div className="user-form-modal-overlay" onClick={closeAddModal}>
          <div className="user-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="user-form-modal__header">
              <h5 className="user-form-modal__title">Ajouter un langage</h5>
              <button type="button" className="user-form-modal__close" onClick={closeAddModal} aria-label="Fermer">
                <i className="ti ti-x" />
              </button>
            </div>
            <form onSubmit={handleAddLanguage} className="user-form-modal__body">
              {submitError && (
                <div className="user-form-modal__error">
                  <i className="ti ti-alert-circle me-2" />
                  {submitError}
                </div>
              )}
              <div className="mb-3">
                <label className="form-label">Nom du langage *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ex: Java, PHP, Python"
                  value={languageForm.name}
                  onChange={(e) => setLanguageForm((f) => ({ ...f, name: e.target.value }))}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Nom d'affichage</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ex: Java, PHP, Python (optionnel)"
                  value={languageForm.displayName}
                  onChange={(e) => setLanguageForm((f) => ({ ...f, displayName: e.target.value }))}
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Version</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ex: 17, 8.1, 3.11 (optionnel)"
                  value={languageForm.version}
                  onChange={(e) => setLanguageForm((f) => ({ ...f, version: e.target.value }))}
                />
              </div>
              <div className="mb-4">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="add-isActive"
                    checked={languageForm.isActive}
                    onChange={(e) => setLanguageForm((f) => ({ ...f, isActive: e.target.checked }))}
                  />
                  <label className="form-check-label" htmlFor="add-isActive">
                    Actif
                  </label>
                </div>
              </div>
              <div className="user-form-modal__footer">
                <button type="button" className="btn btn-light" onClick={closeAddModal}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                  {submitLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      Ajout...
                    </>
                  ) : (
                    'Ajouter'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Modifier langage */}
      {editingLanguage && (
        <div className="user-form-modal-overlay" onClick={closeEditModal}>
          <div className="user-form-modal" onClick={(e) => e.stopPropagation()}>
            <div className="user-form-modal__header">
              <h5 className="user-form-modal__title">Modifier le langage</h5>
              <button type="button" className="user-form-modal__close" onClick={closeEditModal} aria-label="Fermer">
                <i className="ti ti-x" />
              </button>
            </div>
            <form onSubmit={handleUpdateLanguage} className="user-form-modal__body">
              {submitError && (
                <div className="user-form-modal__error">
                  <i className="ti ti-alert-circle me-2" />
                  {submitError}
                </div>
              )}
              <div className="mb-3">
                <label className="form-label">Nom du langage *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ex: Java, PHP, Python"
                  value={languageForm.name}
                  onChange={(e) => setLanguageForm((f) => ({ ...f, name: e.target.value }))}
                  required
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Nom d'affichage</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ex: Java, PHP, Python (optionnel)"
                  value={languageForm.displayName}
                  onChange={(e) => setLanguageForm((f) => ({ ...f, displayName: e.target.value }))}
                />
              </div>
              <div className="mb-3">
                <label className="form-label">Version</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Ex: 17, 8.1, 3.11 (optionnel)"
                  value={languageForm.version}
                  onChange={(e) => setLanguageForm((f) => ({ ...f, version: e.target.value }))}
                />
              </div>
              <div className="mb-4">
                <div className="form-check">
                  <input
                    className="form-check-input"
                    type="checkbox"
                    id="edit-isActive"
                    checked={languageForm.isActive}
                    onChange={(e) => setLanguageForm((f) => ({ ...f, isActive: e.target.checked }))}
                  />
                  <label className="form-check-label" htmlFor="edit-isActive">
                    Actif
                  </label>
                </div>
              </div>
              <div className="user-form-modal__footer">
                <button type="button" className="btn btn-light" onClick={closeEditModal}>
                  Annuler
                </button>
                <button type="submit" className="btn btn-primary" disabled={submitLoading}>
                  {submitLoading ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                      Enregistrement...
                    </>
                  ) : (
                    'Enregistrer'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <footer className="footer">
        <div className="container-fluid">
          <div className="row">
            <div className="col-md-6 text-center text-md-start">
              © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">Langages</span>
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
