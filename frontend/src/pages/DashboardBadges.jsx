import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './DashboardUsers.css';

import { API_BASE_URL } from '../config/api';
const API = API_BASE_URL;
const RULE_TYPE_OPTIONS = [
  { value: 'COMPETITION_WINS', label: 'Competition wins' },
  { value: 'QUIZ_SCORE', label: 'Quiz score (%)' },
  { value: 'HACKATHON_SUBMISSIONS', label: 'Hackathon submissions' },
  { value: 'PATH_LEVELS_FINISHED', label: 'Path levels finished' },
  { value: 'SOLO_STAGES_FINISHED', label: 'Solo stages finished' },
  { value: 'CHALLENGES_COMPLETED', label: 'Challenges completed' },
];

const defaultThresholdForRuleType = (ruleType) => (ruleType === 'QUIZ_SCORE' ? '80' : '1');

export default function DashboardBadges() {
  const [badges, setBadges] = useState([]);
  const [usersStats, setUsersStats] = useState([]);
  const [imageOptions, setImageOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [uploadingEditImage, setUploadingEditImage] = useState(false);
  const [editingBadgeKey, setEditingBadgeKey] = useState('');
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [badgePendingDelete, setBadgePendingDelete] = useState(null);
  const [badgeFilter, setBadgeFilter] = useState('');
  const [createTouched, setCreateTouched] = useState({
    name: false,
    description: false,
    ruleType: false,
    image: false,
  });

  const [form, setForm] = useState({
    key: '',
    name: '',
    description: '',
    imagePath: '',
    ruleType: 'COMPETITION_WINS',
    ruleThreshold: '1',
  });
  const [selectedImageFile, setSelectedImageFile] = useState(null);
  const [selectedImagePreviewUrl, setSelectedImagePreviewUrl] = useState('');
  const [editForm, setEditForm] = useState({
    key: '',
    name: '',
    description: '',
    imagePath: '',
    ruleType: 'COMPETITION_WINS',
    ruleThreshold: '1',
  });
  const [editSelectedImageFile, setEditSelectedImageFile] = useState(null);
  const [editSelectedImagePreviewUrl, setEditSelectedImagePreviewUrl] = useState('');

  const resetForm = () => {
    setForm({
      key: '',
      name: '',
      description: '',
      imagePath: '',
      ruleType: 'COMPETITION_WINS',
      ruleThreshold: '1',
    });
    setSelectedImageFile(null);
    setEditingBadgeKey('');
    setCreateTouched({
      name: false,
      description: false,
      ruleType: false,
      image: false,
    });
  };

  const closeEditModal = () => {
    setEditModalOpen(false);
    setEditingBadgeKey('');
    setEditSelectedImageFile(null);
    setEditForm({
      key: '',
      name: '',
      description: '',
      imagePath: '',
      ruleType: 'COMPETITION_WINS',
      ruleThreshold: '1',
    });
  };

  const fetchBadges = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [badgesRes, usersStatsRes, imageOptionsRes] = await Promise.all([
        axios.get(`${API}/badges`, { withCredentials: true }),
        axios.get(`${API}/badges/users-stats`, { withCredentials: true }),
        axios.get(`${API}/badges/admin/image-options`, { withCredentials: true }),
      ]);

      setBadges(Array.isArray(badgesRes.data) ? badgesRes.data : []);
      setUsersStats(Array.isArray(usersStatsRes.data) ? usersStatsRes.data : []);
      setImageOptions(Array.isArray(imageOptionsRes.data) ? imageOptionsRes.data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load badges');
      setBadges([]);
      setUsersStats([]);
      setImageOptions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const submitSmartBadge = async (e) => {
    e.preventDefault();

    if (hasCreateErrors) {
      setCreateTouched({
        name: true,
        description: true,
        ruleType: true,
        image: true,
      });
      return;
    }

    setSaving(true);
    setError(null);
    setSuccess('');

    try {
      let imagePath = form.imagePath.trim() || undefined;

      if (selectedImageFile) {
        setUploadingImage(true);
        const uploadBody = new FormData();
        uploadBody.append('image', selectedImageFile);
        const uploadRes = await axios.post(`${API}/badges/admin/upload-image`, uploadBody, {
          withCredentials: true,
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        imagePath = uploadRes?.data?.imagePath || imagePath;
      }

      const payload = {
        key: form.key.trim() || undefined,
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        imagePath,
        ruleType: form.ruleType,
        ruleThreshold: Number(form.ruleThreshold),
      };

      await axios.post(`${API}/badges/admin/definitions`, payload, { withCredentials: true });
      setSuccess('Badge rule created successfully.');

      resetForm();
      await fetchBadges();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save badge rule');
    } finally {
      setUploadingImage(false);
      setSaving(false);
    }
  };

  const submitEditBadge = async (e) => {
    e.preventDefault();
    if (!editingBadgeKey) return;

    setSavingEdit(true);
    setError(null);
    setSuccess('');

    try {
      let imagePath = editForm.imagePath.trim() || undefined;

      if (editSelectedImageFile) {
        setUploadingEditImage(true);
        const uploadBody = new FormData();
        uploadBody.append('image', editSelectedImageFile);
        const uploadRes = await axios.post(`${API}/badges/admin/upload-image`, uploadBody, {
          withCredentials: true,
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        imagePath = uploadRes?.data?.imagePath || imagePath;
      }

      const payload = {
        key: editForm.key.trim() || undefined,
        name: editForm.name.trim(),
        description: editForm.description.trim() || undefined,
        imagePath,
        ruleType: editForm.ruleType,
        ruleThreshold: Number(editForm.ruleThreshold),
      };

      await axios.patch(`${API}/badges/admin/definitions/${encodeURIComponent(editingBadgeKey)}`, payload, {
        withCredentials: true,
      });

      setSuccess('Badge updated successfully.');
      closeEditModal();
      await fetchBadges();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save badge rule');
    } finally {
      setUploadingEditImage(false);
      setSavingEdit(false);
    }
  };

  const startEditBadge = (badge) => {
    setEditingBadgeKey(badge?.key || '');
    setEditSelectedImageFile(null);
    setEditForm({
      key: badge?.key || '',
      name: badge?.name || '',
      description: badge?.description || '',
      imagePath: badge?.imagePath || '',
      ruleType: badge?.ruleType || 'COMPETITION_WINS',
      ruleThreshold: String(badge?.ruleThreshold || 1),
    });
    setEditModalOpen(true);
    setError(null);
    setSuccess('');
  };

  const openDeleteModal = (badge) => {
    if (!badge?.key) return;
    setBadgePendingDelete(badge);
  };

  const closeDeleteModal = () => {
    setBadgePendingDelete(null);
  };

  const confirmDeleteBadge = async () => {
    const key = badgePendingDelete?.key;
    if (!key) return;

    setError(null);
    setSuccess('');
    try {
      await axios.delete(`${API}/badges/admin/definitions/${encodeURIComponent(key)}`, {
        withCredentials: true,
      });
      if (editingBadgeKey === key) {
        closeEditModal();
      }
      closeDeleteModal();
      await fetchBadges();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete badge');
    }
  };

  const ruleLabel = (ruleType, ruleThreshold) => {
    if (!ruleType || !ruleThreshold) return 'Manual / existing badge';
    if (ruleType === 'COMPETITION_WINS') return `Win ${ruleThreshold} competitions`;
    if (ruleType === 'QUIZ_SCORE') return `Reach ${ruleThreshold}% in a quiz`;
    if (ruleType === 'HACKATHON_SUBMISSIONS') return `Submit ${ruleThreshold} hackathon projects`;
    if (ruleType === 'PATH_LEVELS_FINISHED') return `Finish ${ruleThreshold} path levels`;
    if (ruleType === 'SOLO_STAGES_FINISHED') return `Finish ${ruleThreshold} solo stages`;
    if (ruleType === 'CHALLENGES_COMPLETED') return `Complete ${ruleThreshold} challenges`;
    return `${ruleType} (${ruleThreshold})`;
  };

  const usersWithBadges = usersStats.filter((u) => (u.badgesCount || 0) > 0).length;
  const totalEarnedBadges = usersStats.reduce((sum, u) => sum + (u.badgesCount || 0), 0);
  const normalizedBadgeFilter = badgeFilter.trim().toLowerCase();
  const filteredBadges = badges.filter((badge) => {
    if (!normalizedBadgeFilter) return true;

    const searchValue = [
      badge?.key,
      badge?.name,
      badge?.description,
      ruleLabel(badge?.ruleType, badge?.ruleThreshold),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return searchValue.includes(normalizedBadgeFilter);
  });

  const setCreateRuleType = (nextRuleType) => {
    setForm((prev) => ({
      ...prev,
      ruleType: nextRuleType,
      ruleThreshold: prev.ruleType === nextRuleType ? prev.ruleThreshold : defaultThresholdForRuleType(nextRuleType),
    }));
    setCreateTouched((prev) => ({ ...prev, ruleType: true }));
  };

  const createErrors = {
    name: !form.name.trim() ? 'This field is required.' : '',
    description: !form.description.trim() ? 'This field is required.' : '',
    ruleType: !form.ruleType ? 'Please choose a rule type.' : '',
    image: !(selectedImageFile || form.imagePath.trim()) ? 'Please select an image file or choose one from the list.' : '',
  };
  const hasCreateErrors = Boolean(createErrors.name || createErrors.description || createErrors.ruleType || createErrors.image);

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

  useEffect(() => {
    if (!selectedImageFile) {
      setSelectedImagePreviewUrl('');
      return;
    }

    const objectUrl = URL.createObjectURL(selectedImageFile);
    setSelectedImagePreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [selectedImageFile]);

  useEffect(() => {
    if (!editSelectedImageFile) {
      setEditSelectedImagePreviewUrl('');
      return;
    }

    const objectUrl = URL.createObjectURL(editSelectedImageFile);
    setEditSelectedImagePreviewUrl(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [editSelectedImageFile]);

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

        {success && (
          <div className="alert alert-success" role="alert">{success}</div>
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
            <div className="card mb-3">
              <div className="card-header border-light">
                <h4 className="card-title mb-0">
                  Create new badge
                </h4>
              </div>
              <div className="card-body">
                <form onSubmit={submitSmartBadge} className="row g-3" noValidate>
                  <div className="col-md-4">
                    <label className="form-label">Badge key (optional)</label>
                    <input
                      className="form-control"
                      value={form.key}
                      onChange={(e) => setForm((prev) => ({ ...prev, key: e.target.value }))}
                      placeholder="auto_from_name_if_empty"
                      maxLength={80}
                      disabled={Boolean(editingBadgeKey)}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Badge name</label>
                    <input
                      className={`form-control ${createTouched.name && createErrors.name ? 'is-invalid' : ''}`}
                      value={form.name}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                      onBlur={() => setCreateTouched((prev) => ({ ...prev, name: true }))}
                      maxLength={120}
                    />
                    {createTouched.name && createErrors.name && (
                      <small className="text-danger d-block mt-1">{createErrors.name}</small>
                    )}
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Rule type</label>
                    <div className="badge-rule-control" role="radiogroup" aria-label="Badge rule type">
                      {RULE_TYPE_OPTIONS.map((option) => (
                        <button
                          key={option.value}
                          type="button"
                          className={`badge-rule-pill ${form.ruleType === option.value ? 'is-active' : ''}`}
                          aria-pressed={form.ruleType === option.value}
                          onClick={() => setCreateRuleType(option.value)}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    {createTouched.ruleType && createErrors.ruleType && (
                      <small className="text-danger d-block mt-1">{createErrors.ruleType}</small>
                    )}
                  </div>
                  <div className="col-md-8">
                    <label className="form-label">Description</label>
                    <input
                      className={`form-control ${createTouched.description && createErrors.description ? 'is-invalid' : ''}`}
                      value={form.description}
                      onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                      onBlur={() => setCreateTouched((prev) => ({ ...prev, description: true }))}
                      placeholder="How to get this badge"
                      maxLength={600}
                    />
                    {createTouched.description && createErrors.description && (
                      <small className="text-danger d-block mt-1">{createErrors.description}</small>
                    )}
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">
                      Threshold{form.ruleType === 'QUIZ_SCORE' ? ' (%)' : ''}
                    </label>
                    <input
                      type="number"
                      className="form-control"
                      min={1}
                      max={form.ruleType === 'QUIZ_SCORE' ? 100 : undefined}
                      value={form.ruleThreshold}
                      onChange={(e) => setForm((prev) => ({ ...prev, ruleThreshold: e.target.value }))}
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Badge image</label>
                    <select
                      className={`form-select ${createTouched.image && createErrors.image ? 'is-invalid' : ''}`}
                      value={form.imagePath}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, imagePath: e.target.value }));
                        setSelectedImageFile(null);
                        setCreateTouched((prev) => ({ ...prev, image: true }));
                      }}
                    >
                      <option value="">No image</option>
                      {imageOptions.map((img) => (
                        <option key={img} value={img}>{img}</option>
                      ))}
                    </select>
                    <small className="text-muted d-block mt-1">Or upload a new image from your computer:</small>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                      className={`form-control mt-2 ${createTouched.image && createErrors.image ? 'is-invalid' : ''}`}
                      onChange={(e) => {
                        const file = e.target.files?.[0] || null;
                        setSelectedImageFile(file);
                        setCreateTouched((prev) => ({ ...prev, image: true }));
                      }}
                    />
                    {createTouched.image && createErrors.image && (
                      <small className="text-danger d-block mt-1">{createErrors.image}</small>
                    )}
                  </div>
                  <div className="col-md-6 d-flex align-items-end">
                    {selectedImagePreviewUrl ? (
                      <div
                        className="w-100 d-flex align-items-center gap-3"
                        style={{
                          border: '1px solid #dbe2ef',
                          borderRadius: 12,
                          minHeight: 128,
                          padding: '10px 12px',
                          background: '#f8fbff',
                        }}
                      >
                        <img
                          src={selectedImagePreviewUrl}
                          alt="Selected badge preview"
                          style={{
                            width: 108,
                            height: 108,
                            objectFit: 'contain',
                            borderRadius: 10,
                            border: '1px solid #e5e7eb',
                            background: '#fff',
                            padding: 6,
                          }}
                        />
                        <div>
                          <div className="fw-semibold">Selected image preview</div>
                          <div className="text-muted" style={{ fontSize: 12 }}>{selectedImageFile?.name}</div>
                        </div>
                      </div>
                    ) : form.imagePath ? (
                      <img
                        src={`${API}${form.imagePath}`}
                        alt="Badge preview"
                        style={{ width: 56, height: 56, objectFit: 'contain' }}
                      />
                    ) : (
                      <span className="text-muted">No preview</span>
                    )}
                  </div>
                  <div className="col-12">
                    <button className="btn btn-primary" type="submit" disabled={saving || uploadingImage}>
                      {uploadingImage
                        ? 'Uploading image...'
                        : saving
                          ? 'Creating...'
                          : 'Create badge rule'}
                    </button>
                  </div>
                </form>
              </div>
            </div>

            <div className="card">
              <div className="card-header border-light justify-content-between d-flex align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0">All badge definitions</h4>
                <div style={{ minWidth: 260, maxWidth: 360, width: '100%' }}>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Filter badges by key, name, rule..."
                    value={badgeFilter}
                    onChange={(e) => setBadgeFilter(e.target.value)}
                    aria-label="Filter badges"
                  />
                </div>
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
                ) : filteredBadges.length === 0 ? (
                  <div className="text-center py-5 text-muted">No badges match your filter.</div>
                ) : (
                  <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                    <thead>
                      <tr>
                        <th>Badge</th>
                        <th>Key</th>
                        <th>Name</th>
                        <th>Description</th>
                        <th>Rule</th>
                        <th>Created</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBadges.map((b, index) => (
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
                          <td className="text-muted" style={{ maxWidth: 260, whiteSpace: 'normal' }}>
                            {ruleLabel(b.ruleType, b.ruleThreshold)}
                          </td>
                          <td className="text-muted">
                            {b.createdAt
                              ? new Date(b.createdAt).toLocaleString('en-US', {
                                  dateStyle: 'short',
                                  timeStyle: 'medium',
                                })
                              : '—'}
                          </td>
                          <td>
                            {b.ruleType ? (
                              <div className="d-flex gap-2">
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-primary"
                                  onClick={() => startEditBadge(b)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-outline-danger"
                                  onClick={() => openDeleteModal(b)}
                                >
                                  Delete
                                </button>
                              </div>
                            ) : (
                              <span className="text-muted">Built-in</span>
                            )}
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
          </div>
        </div>
      </div>

            {editModalOpen && (
              <div className="user-form-modal-overlay" onMouseDown={closeEditModal}>
                <div className="user-form-modal badge-edit-modal" onMouseDown={(e) => e.stopPropagation()}>
                  <div className="user-form-modal__header">
                    <h4 className="user-form-modal__title">Edit badge: {editingBadgeKey}</h4>
                    <button type="button" className="user-form-modal__close" onClick={closeEditModal} aria-label="Close">
                      ×
                    </button>
                  </div>
                  <div className="user-form-modal__body">
                    <form onSubmit={submitEditBadge} className="row g-3" noValidate>
                      <div className="col-md-4">
                        <label className="form-label">Badge key</label>
                        <input
                          className="form-control"
                          value={editForm.key}
                          disabled
                          maxLength={80}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">Badge name</label>
                        <input
                          className="form-control"
                          value={editForm.name}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, name: e.target.value }))}
                          maxLength={120}
                        />
                      </div>
                      <div className="col-md-4">
                        <label className="form-label">Rule type</label>
                        <select
                          className="form-select"
                          value={editForm.ruleType}
                          onChange={(e) =>
                            setEditForm((prev) => ({
                              ...prev,
                              ruleType: e.target.value,
                              ruleThreshold: e.target.value === 'QUIZ_SCORE' ? '80' : '1',
                            }))
                          }
                        >
                          <option value="COMPETITION_WINS">Competition wins</option>
                          <option value="QUIZ_SCORE">Quiz score (%)</option>
                          <option value="HACKATHON_SUBMISSIONS">Hackathon submissions</option>
                          <option value="PATH_LEVELS_FINISHED">Path levels finished</option>
                          <option value="SOLO_STAGES_FINISHED">Solo stages finished</option>
                          <option value="CHALLENGES_COMPLETED">Challenges completed</option>
                        </select>
                      </div>

                      <div className="col-md-8">
                        <label className="form-label">Description</label>
                        <input
                          className="form-control"
                          value={editForm.description}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, description: e.target.value }))}
                          placeholder="How to get this badge"
                          maxLength={600}
                        />
                      </div>

                      <div className="col-md-4">
                        <label className="form-label">
                          Threshold{editForm.ruleType === 'QUIZ_SCORE' ? ' (%)' : ''}
                        </label>
                        <input
                          type="number"
                          className="form-control"
                          min={1}
                          max={editForm.ruleType === 'QUIZ_SCORE' ? 100 : undefined}
                          value={editForm.ruleThreshold}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, ruleThreshold: e.target.value }))}
                        />
                      </div>

                      <div className="col-md-6">
                        <label className="form-label">Badge image</label>
                        <select
                          className="form-select"
                          value={editForm.imagePath}
                          onChange={(e) => {
                            setEditForm((prev) => ({ ...prev, imagePath: e.target.value }));
                            setEditSelectedImageFile(null);
                          }}
                        >
                          <option value="">No image</option>
                          {imageOptions.map((img) => (
                            <option key={img} value={img}>{img}</option>
                          ))}
                        </select>
                        <small className="text-muted d-block mt-1">Or upload a new image from your computer:</small>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/gif,image/webp,image/svg+xml"
                          className="form-control mt-2"
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            setEditSelectedImageFile(file);
                          }}
                        />
                      </div>

                      <div className="col-md-6 d-flex align-items-end">
                        {editSelectedImagePreviewUrl ? (
                          <div
                            className="w-100 d-flex align-items-center gap-3"
                            style={{
                              border: '1px solid #dbe2ef',
                              borderRadius: 12,
                              minHeight: 128,
                              padding: '10px 12px',
                              background: '#f8fbff',
                            }}
                          >
                            <img
                              src={editSelectedImagePreviewUrl}
                              alt="Selected badge preview"
                              style={{
                                width: 108,
                                height: 108,
                                objectFit: 'contain',
                                borderRadius: 10,
                                border: '1px solid #e5e7eb',
                                background: '#fff',
                                padding: 6,
                              }}
                            />
                            <div>
                              <div className="fw-semibold">Selected image preview</div>
                              <div className="text-muted" style={{ fontSize: 12 }}>{editSelectedImageFile?.name}</div>
                            </div>
                          </div>
                        ) : editForm.imagePath ? (
                          <img
                            src={`${API}${editForm.imagePath}`}
                            alt="Badge preview"
                            style={{ width: 56, height: 56, objectFit: 'contain' }}
                          />
                        ) : (
                          <span className="text-muted">No preview</span>
                        )}
                      </div>

                      <div className="col-12 d-flex justify-content-end gap-2 pt-2">
                        <button type="button" className="btn btn-outline-secondary" onClick={closeEditModal}>
                          Cancel
                        </button>
                        <button className="btn btn-primary" type="submit" disabled={savingEdit || uploadingEditImage}>
                          {uploadingEditImage
                            ? 'Uploading image...'
                            : savingEdit
                              ? 'Saving...'
                              : 'Save badge changes'}
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {badgePendingDelete && (
              <div className="user-form-modal-overlay" onMouseDown={closeDeleteModal}>
                <div className="badge-delete-modal" onMouseDown={(e) => e.stopPropagation()}>
                  <div className="badge-delete-modal__header">
                    <h4 className="badge-delete-modal__title">Delete badge?</h4>
                    <button type="button" className="user-form-modal__close" onClick={closeDeleteModal} aria-label="Close">
                      ×
                    </button>
                  </div>
                  <div className="badge-delete-modal__body">
                    <div className="badge-delete-modal__alert-row">
                      <div className="badge-delete-modal__alert" aria-hidden="true">!</div>
                      <div>
                        <p className="badge-delete-modal__eyebrow">Destructive action</p>
                        <p className="badge-delete-modal__message">
                          This badge and all linked earned records will be removed permanently.
                        </p>
                      </div>
                    </div>
                    <div className="badge-delete-modal__badge-key">{badgePendingDelete.key}</div>
                    <p className="badge-delete-modal__note">This action cannot be undone.</p>
                    <div className="badge-delete-modal__actions">
                      <button type="button" className="btn badge-delete-modal__cancel" onClick={closeDeleteModal}>
                        Cancel
                      </button>
                      <button type="button" className="btn badge-delete-modal__confirm" onClick={confirmDeleteBadge}>
                        Yes, delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
    </div>
  );
}
