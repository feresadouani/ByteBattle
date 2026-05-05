import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { Editor } from '@monaco-editor/react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import './SoloStageArena.css';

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

export default function SoloStageArena() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [stage, setStage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [solution, setSolution] = useState('');
  const [timeRemaining, setTimeRemaining] = useState(null);

  const [runInput, setRunInput] = useState('');
  const [runOutput, setRunOutput] = useState(null);
  const [runLoading, setRunLoading] = useState(false);

  const [result, setResult] = useState(null); // evaluation + coaching

  const startedAtRef = useRef(null);
  const monacoLang = useMemo(() => toMonacoLanguage(stage?.language), [stage?.language]);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setMessage('');
      try {
        const { data } = await axios.get(`${API}/solo/stages/${id}`, { withCredentials: true });
        setStage(data);
        setSolution((data?.starterCode ?? '').toString());
        startedAtRef.current = new Date();
      } catch (error) {
        setStage(null);
        setMessage('Error loading stage: ' + (error.response?.data?.message || error.message));
      } finally {
        setLoading(false);
      }
    };
    if (id) load();
  }, [id]);

  // Stage timer (client-side)
  useEffect(() => {
    if (!stage?.timeLimit || !startedAtRef.current) return;
    const interval = setInterval(() => {
      const elapsed = Math.floor((new Date() - new Date(startedAtRef.current)) / 1000);
      const remaining = Number(stage.timeLimit) * 60 - elapsed;
      setTimeRemaining(remaining > 0 ? remaining : 0);
    }, 1000);
    return () => clearInterval(interval);
  }, [stage?.timeLimit, stage?._id]);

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
        `${API}/solo/stages/${id}/run`,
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
    setResult(null);
    try {
      const { data } = await axios.post(
        `${API}/solo/stages/${id}/submit`,
        { solution: solution.trim() },
        { withCredentials: true },
      );
      setResult(data);
    } catch (error) {
      setMessage('Error: ' + (error.response?.data?.message || error.message));
    }
  };

  if (loading) {
    return (
      <div className="body_bg">
        <Header />
        <main className="container py-5 text-center text-white" id="main-content" aria-live="polite" aria-busy="true">
          <h1 className="h3">Loading stage...</h1>
        </main>
        <Footer />
      </div>
    );
  }

  if (!stage) {
    return (
      <div className="body_bg">
        <Header />
        <main className="container py-5 text-center text-white" id="main-content">
          <h1 className="h3">Stage not found</h1>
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
      <main className="container-fluid py-4" id="main-content" aria-label="Solo stage arena">
        <header className="row mb-3" aria-label="Stage status">
          <div className="col-12">
            <div className="card solo-stage-header-card">
              <div className="card-body py-2">
                <div className="row align-items-center">
                  <div className="col-md-6">
                    <h1 className="h5 mb-0">{stage.title}</h1>
                    <span className="text-muted">{stage.difficulty} • {stage.language}</span>
                  </div>
                  <div className="col-md-3 text-center" aria-live="polite" aria-atomic="true">
                    <span className="visually-hidden">Time remaining: </span>
                    <span className="h4 mb-0 solo-stage-timer">
                      {timeRemaining !== null ? formatTime(timeRemaining) : '--:--'}
                    </span>
                  </div>
                  <div className="col-md-3 text-right">
                    <span className="badge badge-warning" style={{ fontSize: '16px' }} role="status">
                      Stage #{stage.orderIndex}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        <div className="row">
          {/* Problem */}
          <section className="col-md-4" aria-labelledby="solo-stage-problem-heading">
            <div className="card solo-stage-panel" style={{ height: '600px' }}>
              <div className="card-header solo-stage-panel-header">
                <h2 id="solo-stage-problem-heading" className="h5 mb-0">Stage</h2>
              </div>
              <div className="card-body" style={{ overflowY: 'auto' }}>
                <p className="text-muted mb-2">{stage.description}</p>
                <p style={{ whiteSpace: 'pre-wrap' }}>{stage.problemStatement}</p>

                <h3 className="h6 mt-4">Test Cases</h3>
                {Array.isArray(stage.testCases) && stage.testCases.length > 0 ? (
                  stage.testCases.map((tc, index) => (
                    <div key={index} className="mb-3 p-2 solo-stage-testcase">
                      <strong>Test {index + 1}:</strong>
                      <div><small>Input: {tc.input}</small></div>
                      <div><small>Expected: {tc.expectedOutput}</small></div>
                    </div>
                  ))
                ) : (
                  <p className="text-muted small mb-0">No test cases provided for this stage.</p>
                )}
              </div>
            </div>
          </section>

          {/* Editor */}
          <section className="col-md-8" aria-labelledby="solo-stage-solution-heading">
            <div className="card solo-stage-panel" style={{ height: '600px' }}>
              <div className="card-header solo-stage-panel-header">
                <h2 id="solo-stage-solution-heading" className="h5 mb-0">Your Solution</h2>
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

              <div className="card-footer solo-stage-footer">
                {result && (
                  <div className={`alert mb-3 ${result.completed ? 'alert-success' : 'alert-warning'}`}>
                    <div className="d-flex justify-content-between flex-wrap gap-2">
                      <div>
                        <strong>{result.completed ? '✅ Stage completed' : '⚠️ Not completed'}:</strong>{' '}
                        Accuracy {result.accuracy}% • Stars {result.stars}/3 • Attempts {result.attempts}
                      </div>
                      <div className="text-muted small">
                        Best: {result.bestScore}% • {result.bestStars}/3
                      </div>
                    </div>
                    <div className="mt-2">{result.feedback}</div>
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
                  <div className="mb-3 solo-stage-run-output p-3 rounded">
                    <strong className="text-info">Run Result</strong>
                    {runOutput.error && <div className="text-danger small mt-1">{runOutput.error}</div>}
                    <div className="mt-2 small text-muted">
                      Exit code: {runOutput.exitCode != null ? runOutput.exitCode : '—'} {runOutput.timedOut && '(timeout)'}
                    </div>
                    <div className="mt-2">
                      <span className="text-muted small">Stdout:</span>
                      <pre className="mb-0 mt-1 p-2 rounded small solo-stage-pre">{runOutput.stdout || '(empty)'}</pre>
                    </div>
                    {runOutput.stderr && (
                      <div className="mt-2">
                        <span className="text-muted small">Stderr:</span>
                        <pre className="mb-0 mt-1 p-2 rounded small text-warning solo-stage-pre">{runOutput.stderr}</pre>
                      </div>
                    )}
                  </div>
                )}

                <div className="mt-3 d-flex justify-content-between flex-wrap gap-3">
                  <div className="d-flex flex-wrap align-items-center gap-4">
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
                  </div>
                  <button type="button" className="btn btn-outline-light" onClick={() => navigate('/mode/solo')}>
                    Back to Stages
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

