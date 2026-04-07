import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import './DashboardUsers.css';

import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

const fmt = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'medium' });
  } catch {
    return iso;
  }
};

const emptyFinalize = {
  scores: {
    innovation: '0',
    code_quality: '0',
    documentation: '0',
    functionality: '0',
    design: '0',
  },
  feedback: {
    innovation: '',
    code_quality: '',
    documentation: '',
    functionality: '',
    design: '',
  },
  summary: '',
};

export default function DashboardProjectReviewDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [review, setReview] = useState(null);
  const [form, setForm] = useState(emptyFinalize);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const scoreKeys = ['innovation', 'code_quality', 'documentation', 'functionality', 'design'];

  useEffect(() => {
    let active = true;

    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await axios.get(`${API}/project-reviews/admin/submissions/${id}`, {
          withCredentials: true,
        });
        if (!active) return;

        setReview(data);

        const seed = data?.finalEvaluation || emptyFinalize;
        setForm({
          scores: {
            innovation: String(seed?.scores?.innovation ?? 0),
            code_quality: String(seed?.scores?.code_quality ?? 0),
            documentation: String(seed?.scores?.documentation ?? 0),
            functionality: String(seed?.scores?.functionality ?? 0),
            design: String(seed?.scores?.design ?? 0),
          },
          feedback: {
            innovation: String(seed?.feedback?.innovation ?? ''),
            code_quality: String(seed?.feedback?.code_quality ?? ''),
            documentation: String(seed?.feedback?.documentation ?? ''),
            functionality: String(seed?.feedback?.functionality ?? ''),
            design: String(seed?.feedback?.design ?? ''),
          },
          summary: String(seed?.summary ?? ''),
        });
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || 'Unable to load submission');
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [id]);

  const isFinalized = review?.status === 'FINALIZED';

  const statusClass = useMemo(() => (isFinalized ? 'bg-success' : 'bg-warning text-dark'), [isFinalized]);

  const onScoreChange = (key, value) => {
    if (value === '') {
      setForm((prev) => ({
        ...prev,
        scores: {
          ...prev.scores,
          [key]: '',
        },
      }));
      return;
    }

    if (!/^\d+$/.test(value)) return;
    const parsed = Number(value);
    const clamped = Math.max(0, Math.min(5, parsed));
    setForm((prev) => ({
      ...prev,
      scores: {
        ...prev.scores,
        [key]: String(clamped),
      },
    }));
  };

  const onFeedbackChange = (key, value) => {
    setForm((prev) => ({
      ...prev,
      feedback: {
        ...prev.feedback,
        [key]: value,
      },
    }));
  };

  const saveFinal = async (e) => {
    e.preventDefault();

    const scoresPayload = {};
    for (const key of scoreKeys) {
      const raw = String(form.scores[key] ?? '').trim();
      if (!raw) {
        setError('All score fields are required (0 to 5).');
        return;
      }
      const parsed = Number(raw);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 5) {
        setError('Scores must be whole numbers between 0 and 5.');
        return;
      }
      scoresPayload[key] = parsed;
    }

    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        scores: scoresPayload,
        feedback: {
          innovation: form.feedback.innovation.trim(),
          code_quality: form.feedback.code_quality.trim(),
          documentation: form.feedback.documentation.trim(),
          functionality: form.feedback.functionality.trim(),
          design: form.feedback.design.trim(),
        },
        summary: form.summary.trim(),
      };

      const { data } = await axios.patch(`${API}/project-reviews/admin/submissions/${id}/finalize`, payload, {
        withCredentials: true,
      });

      setReview(data);
      setSuccess('Review finalized successfully.');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to finalize review');
    } finally {
      setSaving(false);
    }
  };

  const deleteSubmission = async () => {
    const ok = window.confirm('Delete this submission permanently?');
    if (!ok) return;

    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      await axios.delete(`${API}/project-reviews/admin/submissions/${id}`, { withCredentials: true });
      navigate('/dashboard/project-reviews');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete submission');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="content-page">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h4 className="page-main-title m-0">Project Review Detail</h4>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard/project-reviews">Project Reviews</Link></li>
              <li className="breadcrumb-item active">Detail</li>
            </ol>
          </div>
        </div>

        {error && <div className="alert alert-danger">{error}</div>}
        {success && <div className="alert alert-success">{success}</div>}

        <div className="row">
          <div className="col-12">
            <div className="card mb-3">
              <div className="card-header d-flex justify-content-between align-items-center flex-wrap gap-2">
                <h4 className="card-title mb-0">Submission</h4>
                <div className="d-flex gap-2">
                  <Link to="/dashboard/project-reviews" className="btn btn-sm btn-outline-secondary">Back</Link>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={deleteSubmission}
                    disabled={deleting || loading}
                  >
                    {deleting ? 'Deleting...' : 'Delete'}
                  </button>
                </div>
              </div>
              <div className="card-body">
                {loading ? (
                  <div className="text-muted">Loading...</div>
                ) : !review ? (
                  <div className="text-muted">Submission not found.</div>
                ) : (
                  <div className="row g-3">
                    <div className="col-md-8">
                      <div className="fw-semibold mb-1">Repository URL</div>
                      <a href={review.repoUrl} target="_blank" rel="noreferrer">{review.repoUrl}</a>
                    </div>
                    <div className="col-md-4">
                      <div className="fw-semibold mb-1">Status</div>
                      <span className={`badge ${statusClass}`}>{review.status}</span>
                    </div>
                    <div className="col-md-4">
                      <div className="fw-semibold mb-1">Created</div>
                      <div>{fmt(review.createdAt)}</div>
                    </div>
                    <div className="col-md-4">
                      <div className="fw-semibold mb-1">Updated</div>
                      <div>{fmt(review.updatedAt)}</div>
                    </div>
                    {(review.hackathonTitle ||
                      review.participantCount != null ||
                      review.submissionType) ? (
                      <div className="col-12">
                        <div className="alert alert-info mb-0 py-2">
                          {review.hackathonTitle && (
                            <>
                              <strong>Hackathon:</strong> {review.hackathonTitle}
                            </>
                          )}
                          {!review.hackathonTitle &&
                            (review.participantCount != null || review.submissionType) && (
                              <strong>Hackathon submission</strong>
                            )}
                          {review.participantCount != null && (
                            <> · Participants: {review.participantCount}</>
                          )}
                          {review.submissionType && (
                            <> · {review.submissionType === 'GROUP' ? 'Group' : 'Individual'}</>
                          )}
                          {review.submissionType === 'GROUP' && review.groupMemberCount != null && (
                            <> · Group size: {review.groupMemberCount}</>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {!loading && review && (
          <div className="row">
            <div className="col-12">
              <div className="card">
                <div className="card-header">
                  <h4 className="card-title mb-0">Finalize Review</h4>
                </div>
                <div className="card-body">
                  <form onSubmit={saveFinal}>
                    <div className="row g-3">
                      {[
                        ['innovation', 'Innovation'],
                        ['code_quality', 'Code Quality'],
                        ['documentation', 'Documentation'],
                        ['functionality', 'Functionality'],
                        ['design', 'Design / UX'],
                      ].map(([key, label]) => (
                        <div className="col-md-4" key={key}>
                          <label className="form-label">{label} (0-5)</label>
                          <input
                            type="number"
                            className="form-control"
                            min={0}
                            max={5}
                            step={1}
                            inputMode="numeric"
                            value={form.scores[key]}
                            onChange={(e) => onScoreChange(key, e.target.value)}
                            required
                          />
                        </div>
                      ))}

                      {[
                        ['innovation', 'Innovation'],
                        ['code_quality', 'Code Quality'],
                        ['documentation', 'Documentation'],
                        ['functionality', 'Functionality'],
                        ['design', 'Design / UX'],
                      ].map(([key, label]) => (
                        <div className="col-md-6" key={`feedback-${key}`}>
                          <label className="form-label">{label} Feedback</label>
                          <textarea
                            className="form-control"
                            rows={3}
                            value={form.feedback[key]}
                            onChange={(e) => onFeedbackChange(key, e.target.value)}
                            required
                          />
                        </div>
                      ))}

                      <div className="col-12">
                        <label className="form-label">Summary</label>
                        <textarea
                          className="form-control"
                          rows={4}
                          value={form.summary}
                          onChange={(e) => setForm((prev) => ({ ...prev, summary: e.target.value }))}
                          required
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <button type="submit" className="btn btn-success" disabled={saving}>
                        {saving ? 'Saving...' : isFinalized ? 'Update Final Review' : 'Finalize Review'}
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
