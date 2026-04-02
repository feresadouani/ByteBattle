import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import './DashboardUsers.css';

import { API_BASE_URL } from '../config/api';
const API = API_BASE_URL;

export default function DashboardBadges() {
  const [badges, setBadges] = useState([]);
  const [usersStats, setUsersStats] = useState([]);
  const [imageOptions, setImageOptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [editingBadgeKey, setEditingBadgeKey] = useState('');

  const [form, setForm] = useState({
    key: '',
    name: '',
    description: '',
    imagePath: '',
    ruleType: 'COMPETITION_WINS',
    ruleThreshold: '1',
  });
  const [selectedImageFile, setSelectedImageFile] = useState(null);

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

      if (editingBadgeKey) {
        await axios.patch(`${API}/badges/admin/definitions/${encodeURIComponent(editingBadgeKey)}`, payload, {
          withCredentials: true,
        });
        setSuccess('Badge updated successfully.');
      } else {
        await axios.post(`${API}/badges/admin/definitions`, payload, { withCredentials: true });
        setSuccess('Badge rule created successfully.');
      }

      resetForm();
      await fetchBadges();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save badge rule');
    } finally {
      setUploadingImage(false);
      setSaving(false);
    }
  };

  const startEditBadge = (badge) => {
    setEditingBadgeKey(badge?.key || '');
    setSelectedImageFile(null);
    setForm({
      key: badge?.key || '',
      name: badge?.name || '',
      description: badge?.description || '',
      imagePath: badge?.imagePath || '',
      ruleType: badge?.ruleType || 'COMPETITION_WINS',
      ruleThreshold: String(badge?.ruleThreshold || 1),
    });
    setError(null);
    setSuccess('');
  };

  const deleteBadge = async (badge) => {
    const key = badge?.key;
    if (!key) return;
    const ok = window.confirm(`Delete badge "${key}"? This will also remove earned records for this badge.`);
    if (!ok) return;

    setError(null);
    setSuccess('');
    try {
      await axios.delete(`${API}/badges/admin/definitions/${encodeURIComponent(key)}`, {
        withCredentials: true,
      });
      setSuccess('Badge deleted successfully.');
      if (editingBadgeKey === key) {
        resetForm();
      }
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
    return `${ruleType} (${ruleThreshold})`;
  };

  const usersWithBadges = usersStats.filter((u) => (u.badgesCount || 0) > 0).length;
  const totalEarnedBadges = usersStats.reduce((sum, u) => sum + (u.badgesCount || 0), 0);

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
                  {editingBadgeKey ? `Edit badge: ${editingBadgeKey}` : 'Create new badge'}
                </h4>
              </div>
              <div className="card-body">
                <form onSubmit={submitSmartBadge} className="row g-3">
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
                      className="form-control"
                      value={form.name}
                      onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                      required
                      maxLength={120}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label">Rule type</label>
                    <select
                      className="form-select"
                      value={form.ruleType}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          ruleType: e.target.value,
                          ruleThreshold: e.target.value === 'QUIZ_SCORE' ? '80' : '1',
                        }))
                      }
                    >
                      <option value="COMPETITION_WINS">Competition wins</option>
                      <option value="QUIZ_SCORE">Quiz score (%)</option>
                      <option value="HACKATHON_SUBMISSIONS">Hackathon submissions</option>
                    </select>
                  </div>
                  <div className="col-md-8">
                    <label className="form-label">Description</label>
                    <input
                      className="form-control"
                      value={form.description}
                      onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                      placeholder="How to get this badge"
                      maxLength={600}
                    />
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
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label">Badge image</label>
                    <select
                      className="form-select"
                      value={form.imagePath}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, imagePath: e.target.value }));
                        setSelectedImageFile(null);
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
                        setSelectedImageFile(file);
                      }}
                    />
                  </div>
                  <div className="col-md-6 d-flex align-items-end">
                    {selectedImageFile ? (
                      <div className="text-muted">Selected file: {selectedImageFile.name}</div>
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
                          ? (editingBadgeKey ? 'Saving...' : 'Creating...')
                          : (editingBadgeKey ? 'Save badge changes' : 'Create badge rule')}
                    </button>
                    {editingBadgeKey && (
                      <button
                        className="btn btn-outline-secondary ms-2"
                        type="button"
                        onClick={resetForm}
                        disabled={saving || uploadingImage}
                      >
                        Cancel edit
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </div>

            <div className="card">
              <div className="card-header border-light justify-content-between d-flex align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0">All badge definitions</h4>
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
                      {badges.map((b, index) => (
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
                            {b.createdAt ? new Date(b.createdAt).toLocaleString() : '—'}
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
                                  onClick={() => deleteBadge(b)}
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

            <div className="mt-4 text-muted" style={{ fontSize: 12 }}>
              © {new Date().getFullYear()} Dashboard · <span className="fw-semibold">Badges</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
