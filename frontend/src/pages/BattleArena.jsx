import { useState, useEffect, useRef, Fragment } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Editor } from '@monaco-editor/react';
import { useAuth } from '../context/AuthContext';

import Header from '../components/Header';
import Footer from '../components/Footer';

import { API_BASE_URL } from '../config/api';
import './BattleArena.css';

const API = API_BASE_URL;

export default function BattleArena() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [competition, setCompetition] = useState(null);
    const [solution, setSolution] = useState('');
    const [message, setMessage] = useState('');
    const [timeRemaining, setTimeRemaining] = useState(null);
    const [loading, setLoading] = useState(true);
    const [hint, setHint] = useState('');
    const [hintLoading, setHintLoading] = useState(false);
    const [runInput, setRunInput] = useState('');
    const [runOutput, setRunOutput] = useState(null);
    const [runLoading, setRunLoading] = useState(false);
    const [cheatAlert, setCheatAlert] = useState(null); // { reason: string } when user cheated
    const gaveUpRef = useRef(false);
    const editorContainerRef = useRef(null);
    const inProgressRef = useRef(false);

    useEffect(() => {
        loadCompetition();
    }, [id]);

    inProgressRef.current = competition?.status === 'IN_PROGRESS';

    /** Strict anti-cheat: on tab switch or paste, give up and lose immediately */
    const giveUpAndLose = async (reason) => {
        if (gaveUpRef.current || !id) return;
        gaveUpRef.current = true;
        try {
            await axios.post(`${API}/competitions/${id}/give-up`, {}, { withCredentials: true });
        } catch (err) {
            console.error('Give-up error:', err);
        }
        setCheatAlert({ reason });
    };

    const closeCheatAlertAndLeave = () => {
        setCheatAlert(null);
        navigate('/competitions', { replace: true });
    };

    useEffect(() => {
        if (!competition || competition.status !== 'IN_PROGRESS') return;
        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                giveUpAndLose('You left the competition tab.');
            }
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => document.removeEventListener('visibilitychange', onVisibility);
    }, [competition?.status, id]);

    useEffect(() => {
        if (!competition || competition.status !== 'IN_PROGRESS') return;
        const onPaste = (e) => {
            if (editorContainerRef.current?.contains(e.target)) {
                e.preventDefault();
                e.stopPropagation();
                giveUpAndLose('Copy-paste is not allowed.');
            }
        };
        document.addEventListener('paste', onPaste, true);
        return () => document.removeEventListener('paste', onPaste, true);
    }, [competition?.status, id]);

    // If user navigates away from battle page (e.g. clicks another route), count as give-up
    useEffect(() => {
        const compId = id;
        return () => {
            if (inProgressRef.current && !gaveUpRef.current && compId) {
                axios.post(`${API}/competitions/${compId}/give-up`, {}, { withCredentials: true }).catch(() => {});
            }
        };
    }, [id]);

    useEffect(() => {
        if (competition && competition.status === 'IN_PROGRESS' && competition.startedAt) {
            const interval = setInterval(() => {
                const elapsed = Math.floor((new Date() - new Date(competition.startedAt)) / 1000);
                const remaining = competition.timeLimit * 60 - elapsed;
                setTimeRemaining(remaining > 0 ? remaining : 0);
            }, 1000);
            return () => clearInterval(interval);
        }
    }, [competition]);

    // POLLING: Check for competition updates (opponent submission or end)
    useEffect(() => {
        if (competition && competition.status === 'IN_PROGRESS') {
            const interval = setInterval(async () => {
                try {
                    const { data } = await axios.get(`${API}/competitions/${id}`, {
                        withCredentials: true
                    });
                    if (data.status === 'FINISHED') {
                        setCompetition(data);
                    }
                } catch (err) {
                    console.error('Battle polling error:', err);
                }
            }, 5000);
            return () => clearInterval(interval);
        }
    }, [competition, id]);


    const loadCompetition = async () => {
        try {
            const { data } = await axios.get(`${API}/competitions/${id}`, {
                withCredentials: true,
            });
            setCompetition(data);
            setLoading(false);
        } catch (error) {
            setMessage('Error loading competition: ' + (error.response?.data?.message || error.message));
            setLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!solution.trim()) {
            setMessage('Please write a solution first');
            return;
        }

        try {
            const { data } = await axios.post(
                `${API}/competitions/${id}/submit`,
                { solution },
                { withCredentials: true }
            );
            setCompetition(data);
            setMessage('Solution submitted! Waiting for opponent to finish their ritual...');
        } catch (error) {
            setMessage('Error: ' + (error.response?.data?.message || error.message));
        }
    };

    const handleGetHint = async () => {
        setHintLoading(true);
        setHint('');
        try {
            const { data } = await axios.post(
                `${API}/competitions/${id}/hint`,
                { solution: solution || undefined },
                { withCredentials: true }
            );
            setHint(data.hint || 'No hint available.');
        } catch (error) {
            setHint('Could not load hint: ' + (error.response?.data?.message || error.message));
        } finally {
            setHintLoading(false);
        }
    };

    const handleRunCode = async () => {
        if (!solution.trim()) {
            setMessage('Please write some code first');
            return;
        }
        setRunLoading(true);
        setRunOutput(null);
        try {
            const { data } = await axios.post(
                `${API}/competitions/${id}/run`,
                { solution: solution.trim(), stdin: runInput.trim() || undefined },
                { withCredentials: true }
            );
            setRunOutput(data);
        } catch (error) {
            setRunOutput({
                stdout: '',
                stderr: '',
                exitCode: null,
                error: error.response?.data?.message || error.message,
            });
        } finally {
            setRunLoading(false);
        }
    };

    const handleEnd = async () => {
        try {
            const { data } = await axios.post(
                `${API}/competitions/${id}/end`,
                {},
                { withCredentials: true }
            );
            setCompetition(data);
            setMessage('Competition ended!');
        } catch (error) {
            setMessage('Error: ' + (error.response?.data?.message || error.message));
        }
    };

    const handleGiveUp = async () => {
        if (!window.confirm('Are you sure you want to give up? Your opponent will win.')) return;

        try {
            const { data } = await axios.post(
                `${API}/competitions/${id}/give-up`,
                {},
                { withCredentials: true }
            );
            setCompetition(data);
            setMessage('You gave up. Competition ended.');
        } catch (error) {
            setMessage('Error: ' + (error.response?.data?.message || error.message));
        }
    };


    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const getMyScore = () => {
        const myScore = competition?.scores?.find(s => s.userId === user?.id);
        return myScore?.score ?? 0;
    };

    const getMyFeedback = () => {
        const myScore = competition?.scores?.find(s => s.userId === user?.id);
        return myScore?.feedback || null;
    };

    const getOpponentScore = () => {
        const opponentId = competition?.participants?.find(p => p !== user?.id);
        const opponentScore = competition?.scores?.find(s => s.userId === opponentId);
        return opponentScore?.score || 0;
    };

    if (loading) {
        return (
            <div className="body_bg">
                <Header />
                <main className="container py-5 text-center text-white" id="main-content" aria-live="polite" aria-busy="true">
                    <h1 className="h3">Loading competition...</h1>
                    <span className="visually-hidden">Please wait.</span>
                </main>
                <Footer />
            </div>
        );
    }

    if (!competition) {
        return (
            <div className="body_bg">
                <Header />
                <main className="container py-5 text-center text-white" id="main-content">
                    <h1 className="h3">Competition not found</h1>
                    <button type="button" className="btn btn_1 mt-3" onClick={() => navigate('/competitions')}>
                        Back to Competitions
                    </button>
                </main>
                <Footer />
            </div>
        );
    }

    const isHost = competition.hostId === user?.id;
    const isFinished = competition.status === 'FINISHED';

    return (
        <div className="body_bg">
            <Header />

            {/* Custom cheat alert modal */}
            {cheatAlert && (
                <div className="cheat-alert-overlay" role="alertdialog" aria-modal="true" aria-labelledby="cheat-alert-title" aria-describedby="cheat-alert-desc">
                    <div className="cheat-alert-card">
                        <div className="cheat-alert-icon" aria-hidden="true">
                            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10" />
                                <line x1="12" y1="8" x2="12" y2="12" />
                                <line x1="12" y1="16" x2="12.01" y2="16" />
                            </svg>
                        </div>
                        <h2 id="cheat-alert-title" className="cheat-alert-title">Fair play violation</h2>
                        <p id="cheat-alert-desc" className="cheat-alert-message">{cheatAlert.reason}</p>
                        <p className="cheat-alert-verdict">You lose this battle.</p>
                        <button
                            type="button"
                            className="cheat-alert-btn"
                            onClick={closeCheatAlertAndLeave}
                            autoFocus
                        >
                            Back to Competitions
                        </button>
                    </div>
                </div>
            )}

            <main className="container-fluid py-4" id="main-content" aria-label="Battle arena">
                {/* Header Bar – live region for timer and status */}
                <header className="row mb-3" aria-label="Battle status">
                    <div className="col-12">
                        <div className="card battle-header-card" style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '2px solid #4a4a6e' }}>
                            <div className="card-body py-2">
                                <div className="row align-items-center">
                                    <div className="col-md-3">
                                        <h1 className="h5 mb-0">{competition.name}</h1>
                                        <span className="text-muted" aria-label={`Difficulty: ${competition.difficulty}`}>{competition.difficulty}</span>
                                    </div>
                                    <div className="col-md-3 text-center" aria-live="polite" aria-atomic="true">
                                        <span className="visually-hidden">Time remaining: </span>
                                        <span className="h4 mb-0 battle-timer" style={{ color: timeRemaining !== null && timeRemaining < 60 ? '#e57373' : '#81c784' }}>
                                            {timeRemaining !== null ? formatTime(timeRemaining) : '--:--'}
                                        </span>
                                    </div>
                                    <div className="col-md-3 text-center">
                                        <span className="h5 mb-0">You: {getMyScore()} | Opponent: {getOpponentScore()}</span>
                                    </div>
                                    <div className="col-md-3 text-right">
                                        {isFinished ? (
                                            <span className="badge badge-success battle-status-badge" style={{ fontSize: '16px' }} role="status">
                                                {competition.winnerId === user?.id ? 'You won!' : 'You lost'}
                                            </span>
                                        ) : (
                                            <span className="badge badge-warning battle-status-badge" style={{ fontSize: '16px' }} role="status">
                                                In progress
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </header>

                <div className="row">
                    {/* Problem Panel */}
                    <section className="col-md-4" aria-labelledby="problem-heading">
                        <div className="card battle-panel" style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '2px solid #4a4a6e', height: '600px' }}>
                            <div className="card-header" style={{ backgroundColor: '#2a2a3e', borderBottom: '2px solid #4a4a6e' }}>
                                <h2 id="problem-heading" className="h5 mb-0">Problem Statement</h2>
                            </div>
                            <div className="card-body" style={{ overflowY: 'auto' }}>
                                <p style={{ whiteSpace: 'pre-wrap' }}>{competition.problemStatement}</p>

                                <h3 className="h6 mt-4">Test Cases</h3>
                                {competition.testCases.map((tc, index) => (
                                    <div key={index} className="mb-3 p-2" style={{ backgroundColor: '#2a2a3e', borderRadius: '5px' }}>
                                        <strong>Test {index + 1}:</strong>
                                        <div><small>Input: {tc.input}</small></div>
                                        <div><small>Expected: {tc.expectedOutput}</small></div>
                                    </div>
                                ))}

                                <p className="mt-4 mb-0"><strong>Language:</strong> {competition.language}</p>
                            </div>
                        </div>
                    </section>

                    {/* Code Editor Panel */}
                    <section className="col-md-8" aria-labelledby="solution-heading">
                        <div className="card battle-panel" style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '2px solid #4a4a6e', height: '600px' }}>
                            <div className="card-header" style={{ backgroundColor: '#2a2a3e', borderBottom: '2px solid #4a4a6e' }}>
                                <h2 id="solution-heading" className="h5 mb-0">Your Solution</h2>
                            </div>
                            <div
                                ref={editorContainerRef}
                                className="card-body d-flex flex-column p-0"
                                style={{ height: '500px', position: 'relative' }}
                                onPaste={!isFinished ? (e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    giveUpAndLose('Copy-paste is not allowed.');
                                } : undefined}
                            >
                                <Editor
                                    height="100%"
                                    defaultLanguage={competition.language === 'cpp' ? 'cpp' : (competition.language === 'python' ? 'python' : 'javascript')}
                                    language={competition.language === 'cpp' ? 'cpp' : (competition.language === 'python' ? 'python' : 'javascript')}
                                    theme="vs-dark"
                                    value={solution}
                                    onChange={(value) => setSolution(value)}
                                    options={{
                                        fontSize: 14,
                                        minimap: { enabled: false },
                                        scrollBeyondLastLine: false,
                                        automaticLayout: true,
                                        readOnly: isFinished || message.includes('Waiting')
                                    }}
                                />
                                {message.includes('Waiting') && !isFinished && (
                                    <div className="position-absolute w-100 h-100 d-flex flex-column align-items-center justify-content-center" style={{ top: 0, left: 0, backgroundColor: 'rgba(13, 17, 23, 0.8)', zIndex: 10, backdropFilter: 'blur(2px)' }} role="status" aria-live="polite">
                                        <div className="spinner-border text-info mb-3" aria-hidden="true"></div>
                                        <h3 className="h4 text-white">Transmitting Data...</h3>
                                        <p className="text-info">Waiting for your opponent to complete their logic sequence.</p>
                                    </div>
                                )}
                            </div>

                            <div className="card-footer" style={{ backgroundColor: '#2a2a3e', borderTop: '2px solid #4a4a6e' }}>
                                {isFinished && competition.aiVerdict && (
                                    <div className="ai-verdict-box p-4 mb-4" style={{ backgroundColor: '#1e1e2d', borderRadius: '12px', borderLeft: '4px solid #00cfd5', boxShadow: '0 4px 15px rgba(0,0,0,0.3)' }}>
                                        <h4 className="text-info mb-3">✨ AI Oracle Verdict</h4>
                                        <p className="lead text-white" style={{ fontStyle: 'italic', lineHeight: '1.6' }}>
                                            {competition.aiVerdict.split('<@').map((part, i) => {
                                                if (i === 0) return <Fragment key={i}>{part}</Fragment>;
                                                const [userId, ...rest] = part.split('>');
                                                return <Fragment key={i}><span className="badge badge-info">{userId === user._id ? 'YOU' : 'Opponent'}</span>{rest.join('>')}</Fragment>;
                                            })}
                                        </p>
                                        <hr style={{ borderColor: '#4a4a6e' }} />
                                        <div className="d-flex align-items-center">
                                            <div className="badge badge-success p-2 mr-3">Winning Strategy ID: {competition.winnerId?.slice(-6).toUpperCase()}</div>
                                            {competition.winnerId === user._id && <div className="text-warning font-weight-bold">💎 +100 XP Gained!</div>}
                                        </div>
                                    </div>
                                )}
                                {getMyFeedback() && (
                                    <div className="alert mb-3 alert-info" style={{ backgroundColor: '#1e2a3a', border: '1px solid #00cfd5', color: '#e0e0e0' }}>
                                        <strong>🤖 AI correction:</strong> {getMyFeedback()}
                                    </div>
                                )}
                                {hint && (
                                    <div className="alert mb-3" style={{ backgroundColor: '#2a2a1e', border: '1px solid #ffc107', color: '#e0e0e0' }}>
                                        <strong>💡 Hint:</strong> {hint}
                                    </div>
                                )}
                                {message && (
                                    <div className={`alert mb-3 ${message.includes('Error') ? 'alert-danger' : (message.includes('gave up') || message.includes('Waiting') ? 'alert-warning' : 'alert-success')}`}>
                                        {message}
                                    </div>
                                )}

                                {!isFinished && (
                                    <div className="mb-3">
                                        <label className="form-label small text-muted mb-1">Entrée pour le test (optionnel)</label>
                                        <textarea
                                            className="form-control font-monospace small"
                                            rows={2}
                                            placeholder={competition.testCases?.[0]?.input ? `Ex: ${competition.testCases[0].input}` : 'Stdin (ex: valeur pour readline)...'}
                                            value={runInput}
                                            onChange={(e) => setRunInput(e.target.value)}
                                            style={{ backgroundColor: '#1e1e2d', color: '#e0e0e0', border: '1px solid #4a4a6e' }}
                                        />
                                    </div>
                                )}

                                {runOutput && (
                                    <div className="mb-3 battle-run-output p-3 rounded" style={{ backgroundColor: '#1e1e2d', border: '1px solid #4a4a6e' }}>
                                        <strong className="text-info">Résultat de l’exécution</strong>
                                        {runOutput.error && <div className="text-danger small mt-1">{runOutput.error}</div>}
                                        {runOutput.stdout && (
                                            <div className="mt-2">
                                                <span className="text-muted small">Stdout:</span>
                                                <pre className="mb-0 mt-1 p-2 rounded small" style={{ backgroundColor: '#0d1117', color: '#c9d1d9', overflow: 'auto', maxHeight: '120px' }}>{runOutput.stdout || '(vide)'}</pre>
                                            </div>
                                        )}
                                        {runOutput.stderr && (
                                            <div className="mt-2">
                                                <span className="text-muted small">Stderr:</span>
                                                <pre className="mb-0 mt-1 p-2 rounded small text-warning" style={{ backgroundColor: '#0d1117', overflow: 'auto', maxHeight: '120px' }}>{runOutput.stderr}</pre>
                                            </div>
                                        )}
                                        <div className="mt-2 small text-muted">
                                            Code de sortie: {runOutput.exitCode != null ? runOutput.exitCode : '—'} {runOutput.timedOut && '(timeout)'}
                                        </div>
                                    </div>
                                )}

                                <div className="mt-3 d-flex justify-content-between flex-wrap gap-2">
                                    <div className="d-flex flex-wrap align-items-center gap-2">
                                        <button
                                            type="button"
                                            className="btn btn_1 battle-action-btn"
                                            onClick={handleSubmit}
                                            disabled={isFinished}
                                            aria-label="Submit your solution"
                                        >
                                            Submit Solution
                                        </button>
                                        {!isFinished && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="btn btn-success battle-action-btn"
                                                    onClick={handleRunCode}
                                                    disabled={runLoading}
                                                    aria-busy={runLoading}
                                                    aria-label={runLoading ? 'Exécution…' : 'Exécuter le code'}
                                                >
                                                    {runLoading ? 'Exécution…' : 'Exécuter'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-info battle-action-btn"
                                                    onClick={handleGetHint}
                                                    disabled={hintLoading}
                                                    aria-busy={hintLoading}
                                                    aria-label={hintLoading ? 'Loading hint' : 'Get a hint'}
                                                >
                                                    {hintLoading ? '…' : 'Get hint'}
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-outline-warning battle-action-btn"
                                                    onClick={handleGiveUp}
                                                    aria-label="Give up and end the competition"
                                                >
                                                    Give Up
                                                </button>
                                            </>
                                        )}
                                    </div>
                                    {isHost && !isFinished && (
                                        <button
                                            type="button"
                                            className="btn btn-danger battle-action-btn"
                                            onClick={handleEnd}
                                            aria-label="End the competition as host"
                                        >
                                            End Competition
                                        </button>
                                    )}
                                    {isFinished && (
                                        <button
                                            type="button"
                                            className="btn btn-outline-light battle-action-btn"
                                            onClick={() => navigate('/competitions')}
                                        >
                                            Back to Competitions
                                        </button>
                                    )}
                                </div>

                            </div>
                        </div>
                    </section>
                </div>
            </main>
            <Footer />
        </div>
    );
}
