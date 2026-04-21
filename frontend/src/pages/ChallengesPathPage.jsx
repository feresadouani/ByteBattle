import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import './ChallengesPathPage.css';

const API = API_BASE_URL;

function getDifficultyClass(order, total) {
  if (total <= 0) return 'challenges-path-stage--medium';
  const third = Math.ceil(total / 3);
  if (order <= third) return 'challenges-path-stage--easy';
  if (order <= 2 * third) return 'challenges-path-stage--medium';
  return 'challenges-path-stage--hard';
}

export default function ChallengesPathPage() {
  const [languages, setLanguages] = useState([]);
  const [selectedLanguage, setSelectedLanguage] = useState(null);
  const [pathLevels, setPathLevels] = useState([]);
  const [loadingLang, setLoadingLang] = useState(true);
  const [loadingPath, setLoadingPath] = useState(false);
  const [error, setError] = useState(null);
  const [openCodeId, setOpenCodeId] = useState(null);
  const [codeAnswer, setCodeAnswer] = useState({});
  const [codeResult, setCodeResult] = useState({});
  /** Unlocked level: level N is playable if order <= unlockedOrder. Correct answer to level N unlocks N+1. */
  const [unlockedOrder, setUnlockedOrder] = useState(1);

  const fetchLanguages = useCallback(async () => {
    setLoadingLang(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/languages/active`, { withCredentials: true });
      setLanguages(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load languages');
      setLanguages([]);
    } finally {
      setLoadingLang(false);
    }
  }, []);

  useEffect(() => {
    fetchLanguages();
  }, [fetchLanguages]);

  const selectLanguage = useCallback((lang) => {
    const name = (lang?.name || lang?.displayName || '').trim().toLowerCase();
    if (!name) return;
    setSelectedLanguage({ name, displayName: lang?.displayName || lang?.name || name });
    setPathLevels([]);
    setError(null);
  }, []);

  useEffect(() => {
    if (!selectedLanguage?.name) return;
    const fetchPath = async () => {
      setLoadingPath(true);
      setError(null);
      try {
        const { data } = await axios.get(`${API}/path-levels?language=${encodeURIComponent(selectedLanguage.name)}`, {
          withCredentials: true,
        });
        setPathLevels(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load path levels');
        setPathLevels([]);
      } finally {
        setLoadingPath(false);
      }
    };
    fetchPath();
  }, [selectedLanguage?.name]);

  const getExpectedAnswers = (level) => {
    if (level.expectedAnswers?.length) return level.expectedAnswers;
    if (level.expectedAnswer != null && String(level.expectedAnswer).trim()) return [level.expectedAnswer.trim()];
    return [];
  };

  const parseUserAnswers = (text) => {
    return text
      .split(/[\n,]/)
      .map((s) => s.trim())
      .filter(Boolean);
  };

  const handleCodeSubmit = (level) => {
    const raw = (codeAnswer[level._id] || '').trim();
    const userAnswers = parseUserAnswers(raw);
    const expectedArr = getExpectedAnswers(level);
    const correct =
      userAnswers.length === expectedArr.length &&
      userAnswers.every((u, i) => u.toLowerCase() === (expectedArr[i] || '').toLowerCase());
    if (correct) {
      setUnlockedOrder((prev) => Math.max(prev, level.order + 1));
    }
    setCodeResult((prev) => ({
      ...prev,
      [level._id]: { correct },
    }));
  };

  const openCodeModal = (level) => {
    setOpenCodeId(level._id);
    setCodeResult((prev) => ({ ...prev, [level._id]: undefined }));
    setCodeAnswer((prev) => ({ ...prev, [level._id]: '' }));
  };

  const closeCodeModal = () => {
    setOpenCodeId(null);
  };

  const backToLanguageSelection = () => {
    setSelectedLanguage(null);
    setPathLevels([]);
    setOpenCodeId(null);
    setCodeAnswer({});
    setCodeResult({});
    setUnlockedOrder(1);
  };

  const loading = loadingLang || (selectedLanguage && loadingPath);
  const showPath = selectedLanguage && !loadingPath && pathLevels.length > 0;
  const showEmptyPath = selectedLanguage && !loadingPath && pathLevels.length === 0 && !error;

  return (
    <div className="body_bg challenges-path-page">
      <Header />
      <main className="challenges-path-main" id="main-content">
        <section className="challenges-path-hero">
          <h1 className="challenges-path-title">Challenge Path</h1>
          <p className="challenges-path-tagline">
            {selectedLanguage
              ? `Parcours : ${selectedLanguage.displayName || selectedLanguage.name}`
              : 'Sélectionnez le langage avec lequel vous voulez jouer, puis complétez le code à chaque niveau.'}
          </p>
        </section>

        {!selectedLanguage ? (
          <>
            {loadingLang ? (
              <section className="challenges-path-loading">
                <div className="spinner-border text-light" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-3 text-white-50">Chargement des langages...</p>
              </section>
            ) : error ? (
              <section className="challenges-path-error">
                <p className="text-warning">{error}</p>
              </section>
            ) : (
              <section className="challenges-path-lang-select" aria-label="Language selection">
                <h2 className="challenges-path-lang-title">Choose a Language</h2>
                <div className="challenges-path-lang-grid">
                  {languages.length === 0 ? (
                    <p className="text-white-50">No active languages. Admin can add them in the dashboard.</p>
                  ) : (
                    languages.map((lang) => (
                      <button
                        key={lang._id}
                        type="button"
                        className="challenges-path-lang-card"
                        onClick={() => selectLanguage(lang)}
                      >
                        <span className="challenges-path-lang-name">{lang.displayName || lang.name}</span>
                        {lang.version && (
                          <span className="challenges-path-lang-version">{lang.version}</span>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </section>
            )}
          </>
        ) : (
          <>
            <div className="challenges-path-back-wrap">
              <button
                type="button"
                className="challenges-path-back-btn"
                onClick={backToLanguageSelection}
              >
                ← Change Language
              </button>
            </div>
            {loadingPath ? (
              <section className="challenges-path-loading">
                <div className="spinner-border text-light" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
                <p className="mt-3 text-white-50">Loading path...</p>
              </section>
            ) : error ? (
              <section className="challenges-path-error">
                <p className="text-warning">{error}</p>
              </section>
            ) : showEmptyPath ? (
              <section className="challenges-path-error">
                <p className="text-white-50">
                  No levels for this language. Admin can add levels in the dashboard.
                </p>
              </section>
            ) : showPath ? (
              <section className="challenges-path-map-wrap" aria-label="Challenge path">
                <div className="challenges-path-map">
                  <div className="challenges-path-road" aria-hidden="true" />
                  {pathLevels.map((level, i) => {
                    const isLeft = i % 2 === 0;
                    const difficultyClass = getDifficultyClass(level.order, pathLevels.length);
                    const isUnlocked = level.order <= unlockedOrder;
                    return (
                      <div
                        key={level._id}
                        className={`challenges-path-node ${isLeft ? 'challenges-path-node--left' : 'challenges-path-node--right'}`}
                        style={{ '--node-order': i }}
                      >
                        <div className="challenges-path-node-connector" aria-hidden="true" />
                        <div
                          className={`challenges-path-stage ${difficultyClass} ${!isUnlocked ? 'challenges-path-stage--locked' : ''}`}
                          data-difficulty={difficultyClass.replace('challenges-path-stage--', '')}
                        >
                          <span className="challenges-path-stage-level" aria-hidden="true">
                            {level.order}
                          </span>
                          <h3 className="challenges-path-stage-name">Level {level.order}</h3>
                          {isUnlocked ? (
                            <button
                              type="button"
                              className="challenges-path-stage-btn challenges-path-stage-btn--code"
                              onClick={() => openCodeModal(level)}
                              aria-expanded={openCodeId === level._id}
                            >
                              Complete Code
                            </button>
                          ) : (
                            <span className="challenges-path-stage-btn challenges-path-stage-btn--locked" aria-disabled="true">
                              Complete level {level.order - 1} to unlock
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}
          </>
        )}
      </main>

      {openCodeId && (() => {
        const level = pathLevels.find((l) => l._id === openCodeId);
        if (!level) return null;
        const totalLevels = pathLevels.length || 1;
        const difficultyClass = getDifficultyClass(level.order, totalLevels).replace('challenges-path-stage--', '');
        const expectedArr = getExpectedAnswers(level);
        const answerHint =
          expectedArr.length <= 1
            ? 'Your answer (replace ___)'
            : `Your answers (${expectedArr.length} blanks: one per line or comma-separated)`;
        return (
          <div
            className="challenges-path-modal-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="challenges-path-modal-title"
            onClick={(e) => e.target === e.currentTarget && closeCodeModal()}
          >
            <div className="challenges-path-modal">
              <div className="challenges-path-modal-header">
                <div className="challenges-path-modal-header-text">
                  <span className="challenges-path-modal-kicker">
                    Challenge Path · Level {level.order} / {totalLevels}
                  </span>
                  <h2 id="challenges-path-modal-title" className="challenges-path-modal-title">
                    Complete Code
                  </h2>
                  <span className={`challenges-path-modal-pill challenges-path-modal-pill--${difficultyClass}`}>
                    Difficulty: {difficultyClass === 'easy' ? 'Easy' : difficultyClass === 'medium' ? 'Medium' : 'Hard'}
                  </span>
                </div>
                <button
                  type="button"
                  className="challenges-path-modal-close"
                  onClick={closeCodeModal}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
              <div className="challenges-path-modal-body">
                <div className="challenges-path-modal-column challenges-path-modal-column--code">
                  <div className="challenges-path-modal-section-title">
                    <span>Code to Complete</span>
                  </div>
                  <pre className="challenges-path-modal-code">
                    <code>{level.code}</code>
                  </pre>
                </div>
                <div className="challenges-path-modal-column challenges-path-modal-column--answer">
                  <div className="challenges-path-modal-section-title">
                    <span>Your Answers</span>
                  </div>
                  <label className="challenges-path-code-label" htmlFor="challenges-path-modal-answer">
                    {answerHint}
                  </label>
                  <textarea
                    id="challenges-path-modal-answer"
                    className="challenges-path-modal-input"
                    rows={expectedArr.length <= 1 ? 3 : Math.min(expectedArr.length + 1, 7)}
                    value={codeAnswer[level._id] || ''}
                    onChange={(e) => setCodeAnswer((prev) => ({ ...prev, [level._id]: e.target.value }))}
                    placeholder={expectedArr.length <= 1 ? 'Ex: +' : 'One answer per line'}
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    className="challenges-path-code-submit"
                    onClick={() => handleCodeSubmit(level)}
                  >
                    Check
                  </button>
                  {codeResult[level._id] && (
                    <div
                      className={`challenges-path-code-result ${codeResult[level._id].correct ? 'correct' : 'incorrect'}`}
                      role="status"
                      aria-live="polite"
                    >
                      {codeResult[level._id].correct ? (
                        level.order < pathLevels.length ? (
                          <>Correct! Level {level.order + 1} is unlocked.</>
                        ) : (
                          <>Correct!</>
                        )
                      ) : (
                        <>Incorrect answer.</>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      <Footer />
    </div>
  );
}
