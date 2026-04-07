import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { API_BASE_URL } from '../config/api';
import './DashboardHackathons.css';

const API = API_BASE_URL;

function toDatetimeLocalValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function minStartDatetimeLocal() {
  const d = new Date();
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  return toDatetimeLocalValue(d.toISOString());
}

function formatDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'medium' });
}

/** Show "See more" when the 2-line preview cannot fit the full text. */
function isLongDescription(text) {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (trimmed.length > 150) return true;
  return trimmed.split(/\r?\n/).filter(Boolean).length > 2;
}

export default function DashboardHackathons() {
  const navigate = useNavigate();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  /** @type {null | Record<string, unknown>} */
  const [previewHackathon, setPreviewHackathon] = useState(null);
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
      setError(err.response?.data?.message || 'Unable to load hackathons');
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
  }, [loading, modalOpen, previewHackathon]);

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

  const openModal = () => {
    resetForm();
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const startMs = new Date(startsAt).getTime();
    if (Number.isNaN(startMs) || startMs < Date.now()) {
      setError('Start date cannot be in the past.');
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
      closeModal();
      await fetchList();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not create hackathon');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id, e) => {
    e?.stopPropagation();
    if (!window.confirm('Delete this hackathon?')) return;
    try {
      await axios.delete(`${API}/hackathons/${id}`, { withCredentials: true });
      await fetchList();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not delete hackathon');
    }
  };

  const togglePublished = async (row, e) => {
    e?.stopPropagation();
    try {
      await axios.patch(
        `${API}/hackathons/${row.id}`,
        { published: !row.published },
        { withCredentials: true },
      );
      await fetchList();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update hackathon');
    }
  };

  const openSubmissions = (rowId) => {
    navigate(`/dashboard/hackathons/${rowId}/submissions`);
  };

  const closePreview = () => {
    setPreviewHackathon(null);
  };

  const goToSubmissionsFromPreview = () => {
    if (!previewHackathon?.id) return;
    const id = previewHackathon.id;
    closePreview();
    navigate(`/dashboard/hackathons/${id}/submissions`);
  };

  return (
    <div className="content-page hackathons-admin-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center flex-wrap gap-2">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Hackathons</h4>
            <p className="text-muted small mb-0 mt-1">
              Click a card to open submitted GitHub repositories.
            </p>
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

        <div className="d-flex justify-content-end align-items-center gap-2 mb-3">
          <button type="button" className="btn btn-primary hackathons-add-btn" onClick={openModal}>
            + Add hackathon
          </button>
          <a href="/hackathons" className="btn btn-sm btn-outline-secondary" target="_blank" rel="noreferrer">
            View public page
          </a>
        </div>

        <div className="hackathons-admin-list">
          {loading ? (
            <div className="text-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading</span>
              </div>
            </div>
          ) : items.length === 0 ? (
            <div className="text-center py-5 text-muted px-3">
              No hackathons yet. Click &quot;Add hackathon&quot; to create one.
            </div>
          ) : (
            <div className="hackathon-cards-grid hackathon-cards-grid--listing">
              {items.map((row) => (
                <article
                  key={row.id}
                  role="button"
                  tabIndex={0}
                  className="hackathon-row hackathon-card hackathon-card--clickable"
                  onClick={() => openSubmissions(row.id)}
                  onKeyDown={(ev) => {
                    if (ev.key === 'Enter' || ev.key === ' ') {
                      ev.preventDefault();
                      openSubmissions(row.id);
                    }
                  }}
                  aria-label={`Open repositories: ${row.title}`}
                >
                  <div className="hackathon-card__inner">
                    <div className="hackathon-card__body min-w-0">
                      <h3 className="hackathon-card__title">{row.title}</h3>
                      <div className="hackathon-card__desc-wrap">
                        <p className="hackathon-card__desc" title={row.description}>
                          <span className="hackathon-card__desc-icon" aria-hidden>
                            📖
                          </span>
                          <span className="hackathon-card__desc-text hackathon-card__desc-text--ellipsis">
                            {row.description}
                          </span>
                        </p>
                        {isLongDescription(row.description) && (
                          <button
                            type="button"
                            className="hackathon-card__see-more"
                            onClick={(e) => {
                              e.stopPropagation();
                              setPreviewHackathon(row);
                            }}
                          >
                            See more
                          </button>
                        )}
                      </div>
                      <div className="hackathon-card__badges">
                        {row.participationKind === 'INDIVIDUAL_ONLY' && (
                          <span className="hackathon-chip hackathon-chip--neutral">Individual</span>
                        )}
                        {row.participationKind === 'GROUP_ONLY' && (
                          <span className="hackathon-chip hackathon-chip--neutral">
                            Group
                            {row.groupMemberCount != null ? ` (${row.groupMemberCount})` : ''}
                          </span>
                        )}
                        {row.canSubmit ? (
                          <span className="hackathon-chip hackathon-chip--success">Submission open</span>
                        ) : (
                          <span
                            className="hackathon-chip hackathon-chip--state"
                            title={row.reason || 'Submission closed'}
                          >
                            {row.reason || 'Submission closed'}
                          </span>
                        )}
                        {row.published ? (
                          <span className="hackathon-chip hackathon-chip--public">Public</span>
                        ) : (
                          <span className="hackathon-chip hackathon-chip--draft">Draft</span>
                        )}
                      </div>
                      <div className="hackathon-card__meta">
                        <span className="hackathon-card__date">
                          <span className="hackathon-card__date-icon" aria-hidden>
                            🗓
                          </span>
                          Ends:&nbsp;{formatDateTime(row.endsAt)}
                        </span>
                      </div>
                      <div className="hackathon-card__cta">
                        <span className="hackathon-card__cta-text">View GitHub repositories</span>
                            <span className="hackathon-card__cta-arrow" aria-hidden>
                              →
                            </span>
                      </div>
                    </div>
                    <div
                      className="hackathon-card__actions row-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className={`hackathon-card__btn ${
                          row.published ? 'hackathon-card__btn--warn' : 'hackathon-card__btn--success'
                        }`}
                        onClick={(e) => togglePublished(row, e)}
                      >
                        {row.published ? 'Unpublish' : 'Publish'}
                      </button>
                      <button
                        type="button"
                        className="hackathon-card__btn hackathon-card__btn--danger"
                        onClick={(e) => handleDelete(row.id, e)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {previewHackathon && (
        <>
          <div className="modal-backdrop fade show" aria-hidden="true" onClick={closePreview} />
          <div
            className="modal fade show hackathons-admin-modal hackathons-preview-modal"
            style={{ display: 'block' }}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="hackPreviewTitle"
          >
            <div className="modal-dialog modal-dialog-scrollable modal-lg">
              <div className="modal-content">
                <div className="modal-header border-bottom">
                  <h5 className="modal-title" id="hackPreviewTitle">
                    {String(previewHackathon.title ?? '')}
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    onClick={closePreview}
                  />
                </div>
                <div className="modal-body hackathons-preview-modal__body">
                  <dl className="row hackathons-preview-meta small mb-3">
                    <dt className="col-sm-3 text-muted">Start</dt>
                    <dd className="col-sm-9">
                      {formatDateTime(previewHackathon.startsAt)}
                    </dd>
                    <dt className="col-sm-3 text-muted">End</dt>
                    <dd className="col-sm-9">
                      {formatDateTime(previewHackathon.endsAt)}
                    </dd>
                    <dt className="col-sm-3 text-muted">Participation</dt>
                    <dd className="col-sm-9">
                      {previewHackathon.participationKind === 'INDIVIDUAL_ONLY' && 'Individual'}
                      {previewHackathon.participationKind === 'GROUP_ONLY' &&
                        `Group${
                          previewHackathon.groupMemberCount != null
                            ? ` (${previewHackathon.groupMemberCount})`
                            : ''
                        }`}
                      {!previewHackathon.participationKind && '—'}
                    </dd>
                    <dt className="col-sm-3 text-muted">Visibility</dt>
                    <dd className="col-sm-9">
                      {previewHackathon.published ? 'Public' : 'Draft'}
                    </dd>
                    <dt className="col-sm-3 text-muted">Submission</dt>
                    <dd className="col-sm-9">
                      {previewHackathon.canSubmit
                        ? 'Open'
                        : String(previewHackathon.reason ?? 'Closed')}
                    </dd>
                  </dl>
                  <h6 className="text-uppercase text-muted small mb-2">Full description</h6>
                  <div className="hackathons-preview-description">
                    {String(previewHackathon.description ?? '')}
                  </div>
                </div>
                <div className="modal-footer border-top">
                  <button type="button" className="btn btn-light" onClick={closePreview}>
                    Close
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={goToSubmissionsFromPreview}
                  >
                    View GitHub repositories
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {modalOpen && (
        <>
          <div className="modal-backdrop fade show" aria-hidden="true" onClick={closeModal} />
          <div
            className="modal fade show hackathons-admin-modal"
            style={{ display: 'block' }}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="hackModalTitle"
          >
            <div className="modal-dialog modal-dialog-scrollable modal-lg">
              <div className="modal-content">
                <div className="modal-header border-bottom">
                  <h5 className="modal-title" id="hackModalTitle">
                    New hackathon
                  </h5>
                  <button type="button" className="btn-close" aria-label="Close" onClick={closeModal} />
                </div>
                <form onSubmit={handleCreate}>
                  <div className="modal-body">
                    <p className="text-muted small">
                      Write the full project brief. Participants submit their GitHub repository on the public page.{' '}
                      <strong>Project Review</strong> opens automatically during the last hour before the end date.
                    </p>
                    <div className="mb-2">
                      <label className="form-label">Title</label>
                      <input
                        className="form-control"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                        maxLength={200}
                      />
                    </div>
                    <div className="mb-2">
                      <label className="form-label">Description / specification</label>
                      <textarea
                        className="form-control"
                        rows={6}
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        required
                      />
                    </div>
                    <div className="mb-2">
                      <label className="form-label">Start date &amp; time</label>
                      <input
                        type="datetime-local"
                        className="form-control"
                        value={startsAt}
                        min={minStartDatetimeLocal()}
                        onChange={(e) => setStartsAt(e.target.value)}
                        required
                      />
                      <span className="form-text text-muted small">Must be later than now.</span>
                    </div>
                    <div className="mb-2">
                      <label className="form-label">End date &amp; time</label>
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
                      <label className="form-label">Participation type</label>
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
                        <option value="INDIVIDUAL_ONLY">Individual only</option>
                        <option value="GROUP_ONLY">Group only</option>
                      </select>
                    </div>
                    {participationKind === 'GROUP_ONLY' && (
                      <div className="mb-2">
                        <label className="form-label">
                          Number of members in the group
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
                    <div className="form-check mb-0">
                      <input
                        id="pub-hack-modal"
                        type="checkbox"
                        className="form-check-input"
                        checked={published}
                        onChange={(e) => setPublished(e.target.checked)}
                      />
                      <label className="form-check-label" htmlFor="pub-hack-modal">
                        Published (visible on /hackathons)
                      </label>
                    </div>
                  </div>
                  <div className="modal-footer border-top">
                    <button type="button" className="btn btn-light" onClick={closeModal}>
                      Cancel
                    </button>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? 'Saving…' : 'Create hackathon'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
