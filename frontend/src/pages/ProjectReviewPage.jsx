import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { Navigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
import './ProjectReview.css';

const API = API_BASE_URL;
const ACTIVE_SUBMISSION_KEY = 'projectReviewActiveSubmissionId';

function ScoreBar({ label, value }) {
  const pct = Math.max(0, Math.min(5, Number(value || 0))) * 20;
  return (
    <div className="review-score-row">
      <div className="review-score-label">{label}</div>
      <div className="review-score-track">
        <div className="review-score-fill" style={{ width: `${pct}%` }} />
      </div>
      <div className="review-score-value">{value}/5</div>
    </div>
  );
}

export default function ProjectReviewPage() {
  const { user, loading } = useAuth();

  const [repoUrl, setRepoUrl] = useState('');
  const [submissionId, setSubmissionId] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [mySubmissions, setMySubmissions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [selectedReview, setSelectedReview] = useState(null);

  const isFinalized = submission?.status === 'FINALIZED';
  const result = submission?.result || null;

  const statusText = useMemo(() => {
    if (isFinalized) return 'Finalized';
    if (submission?.status === 'UNDER_REVIEW') return 'Under Review';
    return 'Ready';
  }, [isFinalized, submission?.status]);

  const recentFinalized = useMemo(
    () => mySubmissions.filter((s) => s?.status === 'FINALIZED').slice(0, 5),
    [mySubmissions],
  );

  const formatDate = (iso) => {
    if (!iso) return '';
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  useEffect(() => {
    if (!selectedReview) return;

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        setSelectedReview(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedReview]);

  useEffect(() => {
    if (loading || !user) return;

    let active = true;

    const restore = async () => {
      setError('');
      const storedId = localStorage.getItem(ACTIVE_SUBMISSION_KEY);
      let restoredCurrent = false;

      if (storedId) {
        try {
          const { data } = await axios.get(`${API}/project-reviews/submissions/${storedId}`, {
            withCredentials: true,
          });
          if (!active) return;
          setSubmissionId(data.id);
          setSubmission(data);
          restoredCurrent = true;
        } catch {
          localStorage.removeItem(ACTIVE_SUBMISSION_KEY);
        }
      }

      try {
        const { data } = await axios.get(`${API}/project-reviews/submissions/my`, {
          withCredentials: true,
        });
        if (!active) return;
        setMySubmissions(Array.isArray(data) ? data : []);
        if (!restoredCurrent && Array.isArray(data) && data.length > 0) {
          const latest = data[0];
          setSubmissionId(latest.id);
          setSubmission(latest);
          localStorage.setItem(ACTIVE_SUBMISSION_KEY, latest.id);
        }
      } catch {
        // Keep page usable even if list fetch fails.
      }
    };

    void restore();

    return () => {
      active = false;
    };
  }, [loading, user]);

  useEffect(() => {
    if (!submissionId) return;

    let active = true;
    let timer = null;

    const load = async () => {
      try {
        const { data } = await axios.get(`${API}/project-reviews/submissions/${submissionId}`, {
          withCredentials: true,
        });
        if (!active) return;
        setSubmission(data);
        localStorage.setItem(ACTIVE_SUBMISSION_KEY, data.id);
        setMySubmissions((prev) => {
          const existing = Array.isArray(prev) ? prev : [];
          const next = existing.some((s) => s.id === data.id)
            ? existing.map((s) => (s.id === data.id ? data : s))
            : [data, ...existing];
          return next;
        });

        if (data?.status !== 'FINALIZED') {
          timer = setTimeout(load, 4000);
        }
      } catch (err) {
        if (!active) return;
        setError(err.response?.data?.message || 'Failed to fetch review status.');
      }
    };

    void load();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [submissionId]);

  const submitRepo = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const { data } = await axios.post(
        `${API}/project-reviews/submissions`,
        { repoUrl: repoUrl.trim() },
        { withCredentials: true },
      );

      setSubmissionId(data.id);
      setSubmission(data);
      localStorage.setItem(ACTIVE_SUBMISSION_KEY, data.id);
      setMySubmissions((prev) => [data, ...(Array.isArray(prev) ? prev.filter((s) => s.id !== data.id) : [])]);
      setRepoUrl('');
    } catch (err) {
      setError(err.response?.data?.message || 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="body_bg">
      <Header />

      <section className="breadcrumb_part">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="breadcrumb_iner">
                <h2>Project Evaluation</h2>
                <div className="breadcrumb_iner_item">
                  <p>Home <span>//</span> Review</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section_padding">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-9">
              <div className="review-shell">
                <div className="review-shell-glow" />

                <div className="review-top">
                  <div>
                    <h3>Submit your Git repository</h3>
                    <p>The review stays hidden until human validation is finalized.</p>
                  </div>
                  <span className={`review-status-chip ${isFinalized ? 'is-final' : 'is-pending'}`}>{statusText}</span>
                </div>

                <form onSubmit={submitRepo} className="review-form">
                  <input
                    className="review-input"
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    required
                  />
                  <button className="btn_1" type="submit" disabled={submitting || !repoUrl.trim()}>
                    {submitting ? 'Submitting...' : 'Submit Repository'}
                  </button>
                </form>

                {error ? <div className="alert alert-danger mt-3">{error}</div> : null}

                {submission ? (
                  <div className={`review-panel ${isFinalized ? 'revealed' : ''}`}>
                    {!isFinalized ? (
                      <div className="review-under-review" aria-live="polite">
                        <div className="review-spinner" />
                        <h4>Under Review</h4>
                        <p>Your repository is currently being reviewed by human admins. Results will appear once they finalize the review.</p>
                        <div className="review-shimmer" />
                      </div>
                    ) : (
                      <div className="review-final">
                        <h4>Final Evaluation</h4>
                        <p className="review-summary">{result?.summary}</p>

                        <div className="review-scores-grid">
                          <ScoreBar label="Innovation" value={result?.scores?.innovation ?? 0} />
                          <ScoreBar label="Code Quality" value={result?.scores?.code_quality ?? 0} />
                          <ScoreBar label="Documentation" value={result?.scores?.documentation ?? 0} />
                          <ScoreBar label="Functionality" value={result?.scores?.functionality ?? 0} />
                          <ScoreBar label="Design / UX" value={result?.scores?.design ?? 0} />
                        </div>

                        <div className="review-feedback-grid">
                          <article>
                            <h6>Innovation</h6>
                            <p>{result?.feedback?.innovation}</p>
                          </article>
                          <article>
                            <h6>Code Quality</h6>
                            <p>{result?.feedback?.code_quality}</p>
                          </article>
                          <article>
                            <h6>Documentation</h6>
                            <p>{result?.feedback?.documentation}</p>
                          </article>
                          <article>
                            <h6>Functionality</h6>
                            <p>{result?.feedback?.functionality}</p>
                          </article>
                          <article>
                            <h6>Design / UX</h6>
                            <p>{result?.feedback?.design}</p>
                          </article>
                        </div>
                      </div>
                    )}
                  </div>
                ) : null}
                <div className="review-history">
                  <h5>Recent Finalized Reviews</h5>
                  {recentFinalized.length === 0 ? (
                    <p className="review-history-empty">No finalized reviews yet.</p>
                  ) : (
                    <div className="review-history-list">
                      {recentFinalized.map((item) => (
                        <button
                          type="button"
                          className="review-history-item"
                          key={item.id}
                          onClick={() => setSelectedReview(item)}
                        >
                          <div className="review-history-head">
                            <span className="review-history-id">Review #{item.id.slice(-6)}</span>
                            <span className="review-history-date">{formatDate(item.finalizedAt || item.updatedAt)}</span>
                          </div>
                          <p className="review-history-url">{item.repoUrl}</p>
                          <div className="review-history-metrics">
                            <span>Innovation: {item?.result?.scores?.innovation ?? 0}</span>
                            <span>Code: {item?.result?.scores?.code_quality ?? 0}</span>
                            <span>Docs: {item?.result?.scores?.documentation ?? 0}</span>
                            <span>Functionality: {item?.result?.scores?.functionality ?? 0}</span>
                            <span>Design: {item?.result?.scores?.design ?? 0}</span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {selectedReview && (
        <div className="review-modal-overlay" role="dialog" aria-modal="true" onClick={() => setSelectedReview(null)}>
          <div className="review-modal" onClick={(e) => e.stopPropagation()}>
            <div className="review-modal-head">
              <div>
                <h4>Review #{selectedReview.id.slice(-6)}</h4>
                <p>{formatDate(selectedReview.finalizedAt || selectedReview.updatedAt)}</p>
              </div>
              <button type="button" className="review-modal-close" onClick={() => setSelectedReview(null)} aria-label="Close review details">
                ×
              </button>
            </div>

            <div className="review-modal-body">
              <a href={selectedReview.repoUrl} target="_blank" rel="noreferrer" className="review-modal-url">
                {selectedReview.repoUrl}
              </a>

              <p className="review-summary">{selectedReview?.result?.summary || 'No summary provided.'}</p>

              <div className="review-scores-grid">
                <ScoreBar label="Innovation" value={selectedReview?.result?.scores?.innovation ?? 0} />
                <ScoreBar label="Code Quality" value={selectedReview?.result?.scores?.code_quality ?? 0} />
                <ScoreBar label="Documentation" value={selectedReview?.result?.scores?.documentation ?? 0} />
                <ScoreBar label="Functionality" value={selectedReview?.result?.scores?.functionality ?? 0} />
                <ScoreBar label="Design / UX" value={selectedReview?.result?.scores?.design ?? 0} />
              </div>

              <div className="review-feedback-grid">
                <article>
                  <h6>Innovation</h6>
                  <p>{selectedReview?.result?.feedback?.innovation || 'No feedback provided.'}</p>
                </article>
                <article>
                  <h6>Code Quality</h6>
                  <p>{selectedReview?.result?.feedback?.code_quality || 'No feedback provided.'}</p>
                </article>
                <article>
                  <h6>Documentation</h6>
                  <p>{selectedReview?.result?.feedback?.documentation || 'No feedback provided.'}</p>
                </article>
                <article>
                  <h6>Functionality</h6>
                  <p>{selectedReview?.result?.feedback?.functionality || 'No feedback provided.'}</p>
                </article>
                <article>
                  <h6>Design / UX</h6>
                  <p>{selectedReview?.result?.feedback?.design || 'No feedback provided.'}</p>
                </article>
              </div>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
