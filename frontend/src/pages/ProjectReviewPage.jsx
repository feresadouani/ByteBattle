import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import { useAuth } from "../context/AuthContext";
import { API_BASE_URL } from "../config/api";
import "./ProjectReview.css";

const API = API_BASE_URL;
const ACTIVE_SUBMISSION_KEY = "projectReviewActiveSubmissionId";

function normalizeSubmissionShape(raw) {
  if (!raw || typeof raw !== "object") return raw;
  if (raw.result) return raw;
  if (raw.finalEvaluation) {
    return {
      ...raw,
      result: raw.finalEvaluation,
    };
  }
  return raw;
}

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
  const [searchParams] = useSearchParams();
  const hackathonIdParam = searchParams.get("hackathon");

  const [hackathon, setHackathon] = useState(null);
  const [hackathonLoadError, setHackathonLoadError] = useState("");
  const [participantCount, setParticipantCount] = useState(1);
  const [submissionType, setSubmissionType] = useState("INDIVIDUAL");
  const [groupMemberCount, setGroupMemberCount] = useState(2);

  const [repoUrl, setRepoUrl] = useState("");
  const [submissionId, setSubmissionId] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [mySubmissions, setMySubmissions] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [selectedReview, setSelectedReview] = useState(null);

  const isFinalized = submission?.status === "FINALIZED";
  const result = submission?.result || null;

  const statusText = useMemo(() => {
    if (isFinalized) return "Finalized";
    if (submission?.status === "UNDER_REVIEW") return "Under Review";
    return "Ready";
  }, [isFinalized, submission?.status]);

  const recentFinalized = useMemo(
    () => mySubmissions.filter((s) => s?.status === "FINALIZED").slice(0, 5),
    [mySubmissions],
  );

  const formatDate = (iso) => {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleString();
    } catch {
      return iso;
    }
  };

  useEffect(() => {
    if (!selectedReview) return;

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        setSelectedReview(null);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedReview]);

  useEffect(() => {
    if (!hackathonIdParam) {
      setHackathon(null);
      setHackathonLoadError("");
      return;
    }

    let alive = true;

    const loadH = async () => {
      setHackathonLoadError("");
      try {
        const { data } = await axios.get(
          `${API}/hackathons/${hackathonIdParam}`,
        );
        if (alive) setHackathon(data);
      } catch (e) {
        if (alive) {
          setHackathon(null);
          setHackathonLoadError(
            e.response?.data?.message ||
              "Hackathon not found or not published.",
          );
        }
      }
    };

    void loadH();
    const interval = setInterval(loadH, 60000);

    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, [hackathonIdParam]);

  useEffect(() => {
    if (!hackathon?.participationKind) return;
    const k = hackathon.participationKind;
    if (k === "GROUP_ONLY") {
      setSubmissionType("GROUP");
      if (hackathon.groupMemberCount != null) {
        const n = hackathon.groupMemberCount;
        setGroupMemberCount(String(n));
        setParticipantCount(n);
      }
    } else if (k === "INDIVIDUAL_ONLY") {
      setSubmissionType("INDIVIDUAL");
      setParticipantCount(1);
    }
  }, [
    hackathon?.id,
    hackathon?.participationKind,
    hackathon?.groupMemberCount,
  ]);

  useEffect(() => {
    if (loading || !user) return;

    let active = true;

    const restore = async () => {
      setError("");
      const storedId = localStorage.getItem(ACTIVE_SUBMISSION_KEY);
      let restoredCurrent = false;

      if (storedId) {
        try {
          const { data } = await axios.get(
            `${API}/project-reviews/submissions/${storedId}`,
            {
              withCredentials: true,
            },
          );
          if (!active) return;
          const normalized = normalizeSubmissionShape(data);
          setSubmissionId(normalized.id);
          setSubmission(normalized);
          restoredCurrent = true;
        } catch {
          localStorage.removeItem(ACTIVE_SUBMISSION_KEY);
        }
      }

      try {
        const { data } = await axios.get(
          `${API}/project-reviews/submissions/my`,
          {
            withCredentials: true,
          },
        );
        if (!active) return;
        const normalizedList = Array.isArray(data)
          ? data.map((item) => normalizeSubmissionShape(item))
          : [];
        setMySubmissions(normalizedList);
        if (!restoredCurrent && normalizedList.length > 0) {
          const latest = normalizedList[0];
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
        const { data } = await axios.get(
          `${API}/project-reviews/submissions/${submissionId}`,
          {
            withCredentials: true,
          },
        );
        if (!active) return;
        const normalized = normalizeSubmissionShape(data);
        setSubmission(normalized);
        localStorage.setItem(ACTIVE_SUBMISSION_KEY, normalized.id);
        setMySubmissions((prev) => {
          const existing = Array.isArray(prev) ? prev : [];
          const next = existing.some((s) => s.id === normalized.id)
            ? existing.map((s) => (s.id === normalized.id ? normalized : s))
            : [normalized, ...existing];
          return next;
        });

        if (normalized?.status !== "FINALIZED") {
          timer = setTimeout(load, 4000);
        }
      } catch (err) {
        if (!active) return;
        setError(
          err.response?.data?.message || "Failed to fetch review status.",
        );
      }
    };

    void load();

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [submissionId]);

  const hackathonBlocksForm = Boolean(
    hackathonIdParam &&
    !hackathonLoadError &&
    hackathon &&
    !hackathon.canSubmit,
  );
  const hackathonFormPending = Boolean(
    hackathonIdParam && !hackathonLoadError && !hackathon,
  );

  const submitRepo = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      const payload = { repoUrl: repoUrl.trim() };
      if (hackathonIdParam) {
        if (!hackathon?.canSubmit) {
          setError(
            hackathon?.submissionReason ||
              "La soumission pour ce hackathon n’est pas ouverte.",
          );
          setSubmitting(false);
          return;
        }
        payload.hackathonId = hackathonIdParam;
        payload.participantCount = Math.min(
          500,
          Math.max(1, parseInt(String(participantCount), 10) || 1),
        );
        const pk = hackathon.participationKind || "EITHER";
        let effectiveType = submissionType;
        let effectiveGmc = null;
        if (pk === "INDIVIDUAL_ONLY") {
          effectiveType = "INDIVIDUAL";
        } else if (pk === "GROUP_ONLY") {
          effectiveType = "GROUP";
          effectiveGmc = hackathon.groupMemberCount;
        } else if (submissionType === "GROUP") {
          effectiveGmc =
            hackathon.groupMemberCount != null
              ? hackathon.groupMemberCount
              : Math.min(
                  50,
                  Math.max(2, parseInt(String(groupMemberCount), 10) || 2),
                );
        }
        payload.submissionType = effectiveType;
        if (effectiveType === "GROUP" && effectiveGmc != null) {
          payload.groupMemberCount = effectiveGmc;
        }
      }

      const { data } = await axios.post(
        `${API}/project-reviews/submissions`,
        payload,
        { withCredentials: true },
      );
      const normalized = normalizeSubmissionShape(data);

      setSubmissionId(normalized.id);
      setSubmission(normalized);
      localStorage.setItem(ACTIVE_SUBMISSION_KEY, normalized.id);
      setMySubmissions((prev) => [
        normalized,
        ...(Array.isArray(prev)
          ? prev.filter((s) => s.id !== normalized.id)
          : []),
      ]);
      setRepoUrl("");
    } catch (err) {
      setError(err.response?.data?.message || "Submission failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="body_bg">
      <Header />

      <section className="breadcrumb_part loc-page-hero">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="breadcrumb_iner">
                <h2>Project Evaluation</h2>
                <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                  <p>
                    <Link to="/">Home</Link> <span aria-hidden="true">//</span>{" "}
                    Review
                  </p>
                </nav>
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
                    <p>
                      The review stays hidden until human validation is
                      finalized.
                    </p>
                  </div>
                  <span
                    className={`review-status-chip ${isFinalized ? "is-final" : "is-pending"}`}
                  >
                    {statusText}
                  </span>
                </div>

                {hackathonIdParam ? (
                  <div
                    className="mb-4 p-3 rounded"
                    style={{
                      background: "rgba(0,207,213,0.08)",
                      border: "1px solid #4a4a6e",
                    }}
                  >
                    <h4 className="h6 text-info mb-2">Hackathon Submission</h4>
                    {hackathonLoadError ? (
                      <p className="text-danger mb-0">{hackathonLoadError}</p>
                    ) : !hackathon ? (
                      <p className="text-white mb-0">
                        Chargement du hackathon…
                      </p>
                    ) : (
                      <>
                        <p className="text-white mb-2">
                          <strong>{hackathon.title}</strong>
                        </p>
                        <p className="small text-white-50 mb-2">
                          {hackathon.participationKind ===
                            "INDIVIDUAL_ONLY" && (
                            <>
                              Participation{" "}
                              <strong>individuelle uniquement</strong>.
                            </>
                          )}
                          {hackathon.participationKind === "GROUP_ONLY" &&
                            hackathon.groupMemberCount != null && (
                              <>
                                Participation en{" "}
                                <strong>groupe uniquement</strong> —{" "}
                                <strong>{hackathon.groupMemberCount}</strong>{" "}
                                membre(s) par équipe.
                              </>
                            )}
                          {hackathon.participationKind === "EITHER" &&
                            (hackathon.groupMemberCount != null ? (
                              <>
                                Individuel ou groupe — si groupe :{" "}
                                <strong>{hackathon.groupMemberCount}</strong>{" "}
                                member(s) required.
                              </>
                            ) : (
                              <>
                                Individuel ou groupe (effectif libre entre 2 et
                                50 si groupe).
                              </>
                            ))}
                          {!hackathon.participationKind && (
                            <>Individuel ou groupe.</>
                          )}
                        </p>
                        {hackathon.canSubmit ? (
                          <p className="text-success small mb-0">
                            Submission window closes on{" "}
                            {hackathon.submissionClosesAt
                              ? new Date(
                                  hackathon.submissionClosesAt,
                                ).toLocaleString()
                              : "—"}
                            .
                          </p>
                        ) : (
                          <p className="text-warning small mb-0">
                            {hackathon.submissionReason ||
                              "Soumission non disponible (hors fenêtre ou hackathon terminé)."}
                          </p>
                        )}
                        <Link
                          to={`/hackathons/${hackathon.id}`}
                          className="btn btn-sm btn-outline-light mt-2"
                        >
                          Fiche hackathon
                        </Link>
                      </>
                    )}
                  </div>
                ) : null}

                <form
                  onSubmit={submitRepo}
                  className="review-form review-form-stack"
                >
                  {hackathonIdParam && hackathon?.canSubmit ? (
                    <>
                      <div className="review-field">
                        <label className="text-white small d-block mb-1">
                          Nombre de participants (personnes impliquées dans le
                          projet)
                        </label>
                        <input
                          className="review-input"
                          type="number"
                          min={1}
                          max={500}
                          value={participantCount}
                          onChange={(e) =>
                            setParticipantCount(Number(e.target.value) || 1)
                          }
                          required
                        />
                      </div>

                      {hackathon.participationKind === "INDIVIDUAL_ONLY" ? (
                        <p className="text-muted small mb-0">
                          Type :{" "}
                          <strong className="text-white">individuel</strong>{" "}
                          (défini par l’organisateur).
                        </p>
                      ) : hackathon.participationKind === "GROUP_ONLY" ? (
                        <div className="review-field">
                          <label className="text-white small d-block mb-1">
                            Number of members in the group (required)
                          </label>
                          <input
                            className="review-input"
                            type="number"
                            readOnly
                            value={
                              hackathon.groupMemberCount ?? groupMemberCount
                            }
                          />
                        </div>
                      ) : (
                        <>
                          <div className="review-field">
                            <span className="text-white small d-block mb-1">
                              Type de participation
                            </span>
                            <div className="d-flex flex-wrap gap-3">
                              <label className="text-white mb-0 d-flex align-items-center gap-2">
                                <input
                                  type="radio"
                                  name="subType"
                                  checked={submissionType === "INDIVIDUAL"}
                                  onChange={() =>
                                    setSubmissionType("INDIVIDUAL")
                                  }
                                />
                                Individuel
                              </label>
                              <label className="text-white mb-0 d-flex align-items-center gap-2">
                                <input
                                  type="radio"
                                  name="subType"
                                  checked={submissionType === "GROUP"}
                                  onChange={() => {
                                    setSubmissionType("GROUP");
                                    if (hackathon.groupMemberCount != null) {
                                      setGroupMemberCount(
                                        String(hackathon.groupMemberCount),
                                      );
                                    }
                                  }}
                                />
                                Groupe
                              </label>
                            </div>
                          </div>
                          {submissionType === "GROUP" ? (
                            <div className="review-field">
                              <label className="text-white small d-block mb-1">
                                Nombre de personnes dans le groupe
                                {hackathon.groupMemberCount != null
                                  ? " (required by organizer)"
                                  : ""}
                              </label>
                              <input
                                className="review-input"
                                type="number"
                                min={2}
                                max={50}
                                readOnly={hackathon.groupMemberCount != null}
                                value={
                                  hackathon.groupMemberCount != null
                                    ? hackathon.groupMemberCount
                                    : groupMemberCount
                                }
                                onChange={(e) =>
                                  setGroupMemberCount(e.target.value)
                                }
                                required
                              />
                            </div>
                          ) : null}
                        </>
                      )}
                    </>
                  ) : null}
                  <input
                    className="review-input"
                    type="url"
                    value={repoUrl}
                    onChange={(e) => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/owner/repository"
                    required
                    disabled={Boolean(
                      hackathonIdParam &&
                      (hackathonBlocksForm ||
                        hackathonFormPending ||
                        hackathonLoadError),
                    )}
                  />
                  <button
                    className="btn_1"
                    type="submit"
                    disabled={
                      submitting ||
                      !repoUrl.trim() ||
                      Boolean(
                        hackathonIdParam &&
                        (hackathonBlocksForm ||
                          hackathonFormPending ||
                          hackathonLoadError),
                      )
                    }
                  >
                    {submitting ? "Submitting..." : "Submit Repository"}
                  </button>
                </form>

                {error ? (
                  <div className="alert alert-danger mt-3">{error}</div>
                ) : null}

                {submission ? (
                  <div
                    className={`review-panel ${isFinalized ? "revealed" : ""}`}
                  >
                    {!isFinalized ? (
                      <div className="review-under-review" aria-live="polite">
                        <div className="review-spinner" />
                        <h4>Under Review</h4>
                        <p>
                          Your repository is currently being reviewed by human
                          admins. Results will appear once they finalize the
                          review.
                        </p>
                        <div className="review-shimmer" />
                      </div>
                    ) : (
                      <div className="review-final">
                        <h4>Final Evaluation</h4>
                        <p className="review-summary">{result?.summary}</p>

                        <div className="review-scores-grid">
                          <ScoreBar
                            label="Innovation"
                            value={result?.scores?.innovation ?? 0}
                          />
                          <ScoreBar
                            label="Code Quality"
                            value={result?.scores?.code_quality ?? 0}
                          />
                          <ScoreBar
                            label="Documentation"
                            value={result?.scores?.documentation ?? 0}
                          />
                          <ScoreBar
                            label="Functionality"
                            value={result?.scores?.functionality ?? 0}
                          />
                          <ScoreBar
                            label="Design / UX"
                            value={result?.scores?.design ?? 0}
                          />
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
                    <p className="review-history-empty">
                      No finalized reviews yet.
                    </p>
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
                            <span className="review-history-id">
                              Review #{item.id.slice(-6)}
                            </span>
                            <span className="review-history-date">
                              {formatDate(item.finalizedAt || item.updatedAt)}
                            </span>
                          </div>
                          <p className="review-history-url">{item.repoUrl}</p>
                          <div className="review-history-metrics">
                            <span>
                              Innovation:{" "}
                              {item?.result?.scores?.innovation ?? 0}
                            </span>
                            <span>
                              Code: {item?.result?.scores?.code_quality ?? 0}
                            </span>
                            <span>
                              Docs: {item?.result?.scores?.documentation ?? 0}
                            </span>
                            <span>
                              Functionality:{" "}
                              {item?.result?.scores?.functionality ?? 0}
                            </span>
                            <span>
                              Design: {item?.result?.scores?.design ?? 0}
                            </span>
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
        <div
          className="review-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedReview(null)}
        >
          <div className="review-modal" onClick={(e) => e.stopPropagation()}>
            <div className="review-modal-head">
              <div>
                <h4>Review #{selectedReview.id.slice(-6)}</h4>
                <p>
                  {formatDate(
                    selectedReview.finalizedAt || selectedReview.updatedAt,
                  )}
                </p>
              </div>
              <button
                type="button"
                className="review-modal-close"
                onClick={() => setSelectedReview(null)}
                aria-label="Close review details"
              >
                ×
              </button>
            </div>

            <div className="review-modal-body">
              <a
                href={selectedReview.repoUrl}
                target="_blank"
                rel="noreferrer"
                className="review-modal-url"
              >
                {selectedReview.repoUrl}
              </a>

              <p className="review-summary">
                {selectedReview?.result?.summary || "No summary provided."}
              </p>

              <div className="review-scores-grid">
                <ScoreBar
                  label="Innovation"
                  value={selectedReview?.result?.scores?.innovation ?? 0}
                />
                <ScoreBar
                  label="Code Quality"
                  value={selectedReview?.result?.scores?.code_quality ?? 0}
                />
                <ScoreBar
                  label="Documentation"
                  value={selectedReview?.result?.scores?.documentation ?? 0}
                />
                <ScoreBar
                  label="Functionality"
                  value={selectedReview?.result?.scores?.functionality ?? 0}
                />
                <ScoreBar
                  label="Design / UX"
                  value={selectedReview?.result?.scores?.design ?? 0}
                />
              </div>

              <div className="review-feedback-grid">
                <article>
                  <h6>Innovation</h6>
                  <p>
                    {selectedReview?.result?.feedback?.innovation ||
                      "No feedback provided."}
                  </p>
                </article>
                <article>
                  <h6>Code Quality</h6>
                  <p>
                    {selectedReview?.result?.feedback?.code_quality ||
                      "No feedback provided."}
                  </p>
                </article>
                <article>
                  <h6>Documentation</h6>
                  <p>
                    {selectedReview?.result?.feedback?.documentation ||
                      "No feedback provided."}
                  </p>
                </article>
                <article>
                  <h6>Functionality</h6>
                  <p>
                    {selectedReview?.result?.feedback?.functionality ||
                      "No feedback provided."}
                  </p>
                </article>
                <article>
                  <h6>Design / UX</h6>
                  <p>
                    {selectedReview?.result?.feedback?.design ||
                      "No feedback provided."}
                  </p>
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
