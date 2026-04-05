import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Editor } from '@monaco-editor/react';
import { useAuth } from '../context/AuthContext';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import './SoloArena.css';

const API = API_BASE_URL;

const toMonacoLanguage = (lang) => {
    if (!lang) return 'javascript';
    const l = String(lang).toLowerCase();
    if (l === 'cpp' || l === 'c++') return 'cpp';
    if (l === 'py' || l === 'python') return 'python';
    if (l === 'js' || l === 'javascript') return 'javascript';
    if (l === 'java') return 'java';
    if (l === 'php') return 'php';
    if (l === 'csharp' || l === 'cs' || l === 'c#') return 'csharp';
    if (l === 'go' || l === 'golang') return 'go';
    if (l === 'rust' || l === 'rs') return 'rust';
    if (l === 'html') return 'html';
    if (l === 'css') return 'css';
    if (l === 'sql') return 'sql';
    return 'javascript';
};

export default function SoloArena() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [challenge, setChallenge] = useState(null);
    const [solution, setSolution] = useState('');
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState('');
    const [timeRemaining, setTimeRemaining] = useState(null);

    const [runInput, setRunInput] = useState('');
    const [runOutput, setRunOutput] = useState(null);
    const [runLoading, setRunLoading] = useState(false);

    const [hint, setHint] = useState('');
    const [hintLoading, setHintLoading] = useState(false);

    const [evaluation, setEvaluation] = useState(null); // { isCorrect, accuracy, feedback }
    const startedAtRef = useRef(null);

    const monacoLang = useMemo(() => toMonacoLanguage(challenge?.language), [challenge?.language]);

    useEffect(() => {
        if (!user) return;
        const load = async () => {
            setLoading(true);
            setMessage('');
            try {
                const { data } = await axios.get(`${API}/challenges/${id}`, { withCredentials: true });
                setChallenge(data);
                setSolution((data?.starterCode ?? '').toString());
                startedAtRef.current = new Date();
            } catch (error) {
                setMessage('Error loading challenge: ' + (error.response?.data?.message || error.message));
                setChallenge(null);
            } finally {
                setLoading(false);
            }
        };
        if (id) load();
    }, [id, user]);

    useEffect(() => {
        if (!challenge?.timeLimit || !startedAtRef.current) return;
        const interval = setInterval(() => {
            const elapsed = Math.floor((new Date() - new Date(startedAtRef.current)) / 1000);
            const remaining = Number(challenge.timeLimit) * 60 - elapsed;
            setTimeRemaining(remaining > 0 ? remaining : 0);
        }, 1000);
        return () => clearInterval(interval);
    }, [challenge?.timeLimit, challenge?._id]);

    const formatTime = (seconds) => {
        const mins = Math.floor((seconds || 0) / 60);
        const secs = (seconds || 0) % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const handleRun = async () => {
        if (!solution.trim()) {
            setMessage('Please write some code first');
            return;
        }
        setRunLoading(true);
        setRunOutput(null);
        setMessage('');
        try {
            const { data } = await axios.post(
                `${API}/challenges/${id}/run`,
                { solution: solution.trim(), stdin: runInput.trim() || undefined },
                { withCredentials: true },
            );
            setRunOutput(data);
        } catch (error) {
            setRunOutput({
                stdout: '',
                stderr: '',
                exitCode: null,
                timedOut: false,
                error: error.response?.data?.message || error.message,
            });
        } finally {
            setRunLoading(false);
        }
    };

    const handleSubmit = async () => {
        if (!solution.trim()) {
            setMessage('Please write a solution first');
            return;
        }
        setMessage('');
        setEvaluation(null);
        try {
            const { data } = await axios.post(
                `${API}/challenges/${id}/submit`,
                { solution: solution.trim() },
                { withCredentials: true },
            );
            setEvaluation(data);
        } catch (error) {
            setMessage('Error: ' + (error.response?.data?.message || error.message));
        }
    };

    const handleGetHint = async () => {
        setHintLoading(true);
        setHint('');
        try {
            const { data } = await axios.post(
                `${API}/challenges/${id}/hint`,
                { solution: solution.trim() || undefined },
                { withCredentials: true },
            );
            setHint(data?.hint || 'No hint available.');
        } catch (error) {
            setHint('Could not load hint: ' + (error.response?.data?.message || error.message));
        } finally {
            setHintLoading(false);
        }
    };

    if (!user) {
        return (
            <div className="body_bg">
                <Header />
                <main className="container py-5 mt-5 text-center text-white" id="main-content">
                    <h1 className="h3">Please log in to access solo challenges</h1>
                </main>
                <Footer />
            </div>
        );
    }

    if (loading) {
        return (
            <div className="body_bg">
                <Header />
                <main className="container py-5 text-center text-white" id="main-content" aria-live="polite" aria-busy="true">
                    <h1 className="h3">Loading challenge...</h1>
                </main>
                <Footer />
            </div>
        );
    }

    if (!challenge) {
        return (
            <div className="body_bg">
                <Header />
                <main className="container py-5 text-center text-white" id="main-content">
                    <h1 className="h3">Challenge not found</h1>
                    {message && <div className="alert alert-danger mt-3">{message}</div>}
                    <button type="button" className="btn btn_1 mt-3" onClick={() => navigate('/mode/solo')}>
                        Back to Solo Mode
                    </button>
                </main>
                <Footer />
            </div>
        );
    }

    return (
        <div className="body_bg">
            <Header />
            <main className="container-fluid py-4" id="main-content" aria-label="Solo challenge arena">
                <header className="row mb-3" aria-label="Solo status">
                    <div className="col-12">
                        <div className="card solo-header-card">
                            <div className="card-body py-2">
                                <div className="row align-items-center">
                                    <div className="col-md-5">
                                        <h1 className="h5 mb-0">{challenge.name}</h1>
                                        <span className="text-muted">{challenge.difficulty}</span>
                                    </div>
                                    <div className="col-md-4 text-center" aria-live="polite" aria-atomic="true">
                                        <span className="visually-hidden">Time remaining: </span>
                                        <span className="h4 mb-0 solo-timer">
                                            {timeRemaining !== null ? formatTime(timeRemaining) : '--:--'}
                                        </span>
                                    </div>
                                    <div className="col-md-3 text-right">
                                        <span className="badge badge-warning" style={{ fontSize: '16px' }} role="status">
                                            Solo mode
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </header>

                <div className="row">
                    {/* Problem Panel */}
                    <section className="col-md-4" aria-labelledby="solo-problem-heading">
                        <div className="card solo-panel" style={{ height: '600px' }}>
                            <div className="card-header solo-panel-header">
                                <h2 id="solo-problem-heading" className="h5 mb-0">Problem Statement</h2>
                            </div>
                            <div className="card-body" style={{ overflowY: 'auto' }}>
                                <p style={{ whiteSpace: 'pre-wrap' }}>{challenge.problemStatement}</p>

                                <h3 className="h6 mt-4">Test Cases</h3>
                                {Array.isArray(challenge.testCases) && challenge.testCases.length > 0 ? (
                                    challenge.testCases.map((tc, index) => (
                                        <div key={index} className="mb-3 p-2 solo-testcase">
                                            <strong>Test {index + 1}:</strong>
                                            <div><small>Input: {tc.input}</small></div>
                                            <div><small>Expected: {tc.expectedOutput}</small></div>
                                        </div>
                                    ))
                                ) : (
                                    <p className="text-muted small mb-0">No test cases provided for this challenge.</p>
                                )}

                                <p className="mt-4 mb-0"><strong>Language:</strong> {challenge.language}</p>
                            </div>
                        </div>
                    </section>

                    {/* Code Editor Panel */}
                    <section className="col-md-8" aria-labelledby="solo-solution-heading">
                        <div className="card solo-panel" style={{ height: '600px' }}>
                            <div className="card-header solo-panel-header">
                                <h2 id="solo-solution-heading" className="h5 mb-0">Your Solution</h2>
                            </div>
                            <div className="card-body d-flex flex-column p-0" style={{ height: '500px' }}>
                                <Editor
                                    height="100%"
                                    defaultLanguage={monacoLang}
                                    language={monacoLang}
                                    theme="vs-dark"
                                    value={solution}
                                    onChange={(value) => setSolution(value ?? '')}
                                    options={{
                                        fontSize: 14,
                                        minimap: { enabled: false },
                                        scrollBeyondLastLine: false,
                                        automaticLayout: true,
                                    }}
                                />
                            </div>

                            <div className="card-footer solo-footer">
                                {evaluation && (
                                    <div className={`alert mb-3 ${evaluation.isCorrect ? 'alert-success' : 'alert-warning'}`}>
                                        <strong>{evaluation.isCorrect ? '✅ Correct' : '⚠️ Not correct'}:</strong>{' '}
                                        Accuracy {evaluation.accuracy}% — {evaluation.feedback}
                                    </div>
                                )}
                                {hint && (
                                    <div className="alert mb-3" style={{ backgroundColor: '#2a2a1e', border: '1px solid #ffc107', color: '#e0e0e0' }}>
                                        <strong>💡 Hint:</strong> {hint}
                                    </div>
                                )}
                                {message && (
                                    <div className={`alert mb-3 ${message.includes('Error') ? 'alert-danger' : 'alert-info'}`}>
                                        {message}
                                    </div>
                                )}

                                <div className="mb-3">
                                    <label className="form-label small text-muted mb-1">Stdin for run (optional)</label>
                                    <textarea
                                        className="form-control font-monospace small"
                                        rows={2}
                                        value={runInput}
                                        onChange={(e) => setRunInput(e.target.value)}
                                        style={{ backgroundColor: '#1e1e2d', color: '#e0e0e0', border: '1px solid #4a4a6e' }}
                                    />
                                </div>

                                {runOutput && (
                                    <div className="mb-3 solo-run-output p-3 rounded">
                                        <strong className="text-info">Run Result</strong>
                                        {runOutput.error && <div className="text-danger small mt-1">{runOutput.error}</div>}
                                        <div className="mt-2 small text-muted">
                                            Exit code: {runOutput.exitCode != null ? runOutput.exitCode : '—'} {runOutput.timedOut && '(timeout)'}
                                        </div>
                                        <div className="mt-2">
                                            <span className="text-muted small">Stdout:</span>
                                            <pre className="mb-0 mt-1 p-2 rounded small solo-pre">{runOutput.stdout || '(empty)'}</pre>
                                        </div>
                                        {runOutput.stderr && (
                                            <div className="mt-2">
                                                <span className="text-muted small">Stderr:</span>
                                                <pre className="mb-0 mt-1 p-2 rounded small text-warning solo-pre">{runOutput.stderr}</pre>
                                            </div>
                                        )}
                                    </div>
                                )}

                                <div className="mt-3 d-flex justify-content-between flex-wrap gap-2">
                                    <div className="d-flex flex-wrap align-items-center gap-2">
                                        <button type="button" className="btn btn_1" onClick={handleSubmit}>
                                            Submit Solution
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-success"
                                            onClick={handleRun}
                                            disabled={runLoading}
                                            aria-busy={runLoading}
                                        >
                                            {runLoading ? 'Running…' : 'Run'}
                                        </button>
                                        <button
                                            type="button"
                                            className="btn btn-outline-info"
                                            onClick={handleGetHint}
                                            disabled={hintLoading}
                                            aria-busy={hintLoading}
                                        >
                                            {hintLoading ? '…' : 'Get hint'}
                                        </button>
                                    </div>
                                    <button type="button" className="btn btn-outline-light" onClick={() => navigate('/mode/solo')}>
                                        Back to Solo Mode
                                    </button>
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

