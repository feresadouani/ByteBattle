import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Editor } from '@monaco-editor/react';
import { useAuth } from '../context/AuthContext';

import Header from '../components/Header';
import Footer from '../components/Footer';

import { API_BASE_URL } from '../config/api';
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

    useEffect(() => {
        loadCompetition();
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
                <div className="container py-5 text-center text-white">
                    <h3>Loading competition...</h3>
                </div>
                <Footer />
            </div>
        );
    }

    if (!competition) {
        return (
            <div className="body_bg">
                <Header />
                <div className="container py-5 text-center text-white">
                    <h3>Competition not found</h3>
                    <button className="btn btn_1 mt-3" onClick={() => navigate('/competitions')}>
                        Back to Competitions
                    </button>
                </div>
                <Footer />
            </div>
        );
    }

    const isHost = competition.hostId === user?.id;
    const isFinished = competition.status === 'FINISHED';

    return (
        <div className="body_bg">
            <Header />
            <div className="container-fluid py-4">
                {/* Header Bar */}
                <div className="row mb-3">
                    <div className="col-12">
                        <div className="card" style={{ backgroundColor: '#1a1a2e', color: 'white', border: '2px solid #4a4a6e' }}>
                            <div className="card-body py-2">
                                <div className="row align-items-center">
                                    <div className="col-md-3">
                                        <h5 className="mb-0">{competition.name}</h5>
                                        <small className="text-muted">{competition.difficulty}</small>
                                    </div>
                                    <div className="col-md-3 text-center">
                                        <h4 className="mb-0" style={{ color: timeRemaining < 60 ? '#F44336' : '#4CAF50' }}>
                                            ⏱️ {timeRemaining !== null ? formatTime(timeRemaining) : '--:--'}
                                        </h4>
                                    </div>
                                    <div className="col-md-3 text-center">
                                        <h5 className="mb-0">
                                            🏆 You: {getMyScore()} | Opponent: {getOpponentScore()}
                                        </h5>
                                    </div>
                                    <div className="col-md-3 text-right">
                                        {isFinished ? (
                                            <span className="badge badge-success" style={{ fontSize: '16px' }}>
                                                {competition.winnerId === user?.id ? '🎉 You Won!' : '😔 You Lost'}
                                            </span>
                                        ) : (
                                            <span className="badge badge-warning" style={{ fontSize: '16px' }}>
                                                ⚔️ In Progress
                                            </span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="row">
                    {/* Problem Panel */}
                    <div className="col-md-4">
                        <div className="card" style={{ backgroundColor: '#1a1a2e', color: 'white', border: '2px solid #4a4a6e', height: '600px' }}>
                            <div className="card-header" style={{ backgroundColor: '#2a2a3e', borderBottom: '2px solid #4a4a6e' }}>
                                <h5>📝 Problem Statement</h5>
                            </div>
                            <div className="card-body" style={{ overflowY: 'auto' }}>
                                <p style={{ whiteSpace: 'pre-wrap' }}>{competition.problemStatement}</p>

                                <h6 className="mt-4">Test Cases:</h6>
                                {competition.testCases.map((tc, index) => (
                                    <div key={index} className="mb-3 p-2" style={{ backgroundColor: '#2a2a3e', borderRadius: '5px' }}>
                                        <strong>Test {index + 1}:</strong>
                                        <div><small>Input: {tc.input}</small></div>
                                        <div><small>Expected: {tc.expectedOutput}</small></div>
                                    </div>
                                ))}

                                <div className="mt-4">
                                    <strong>Language:</strong> {competition.language}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Code Editor Panel */}
                    <div className="col-md-8">
                        <div className="card" style={{ backgroundColor: '#1a1a2e', color: 'white', border: '2px solid #4a4a6e', height: '600px' }}>
                            <div className="card-header" style={{ backgroundColor: '#2a2a3e', borderBottom: '2px solid #4a4a6e' }}>
                                <h5>💻 Your Solution</h5>
                            </div>
                            <div className="card-body d-flex flex-column p-0" style={{ height: '500px', position: 'relative' }}>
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
                                    <div className="position-absolute w-100 h-100 d-flex flex-column align-items-center justify-content-center" style={{ top: 0, left: 0, backgroundColor: 'rgba(13, 17, 23, 0.8)', zIndex: 10, backdropFilter: 'blur(2px)' }}>
                                        <div className="spinner-border text-info mb-3" role="status"></div>
                                        <h4 className="text-white">Transmitting Data...</h4>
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
                                                if (i === 0) return part;
                                                const [userId, ...rest] = part.split('>');
                                                return <><span key={i} className="badge badge-info">{userId === user._id ? 'YOU' : 'Opponent'}</span>{rest.join('>')}</>;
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

                                <div className="mt-3 d-flex justify-content-between">
                                    <div className="d-flex flex-wrap align-items-center gap-2">
                                        <button
                                            className="btn btn_1"
                                            onClick={handleSubmit}
                                            disabled={isFinished}
                                        >
                                            🚀 Submit Solution
                                        </button>
                                        {!isFinished && (
                                            <>
                                                <button
                                                    className="btn btn-outline-info"
                                                    onClick={handleGetHint}
                                                    disabled={hintLoading}
                                                >
                                                    {hintLoading ? '…' : '💡 Get hint'}
                                                </button>
                                                <button
                                                    className="btn btn-outline-warning"
                                                    onClick={handleGiveUp}
                                                >
                                                    🏳️ Give Up
                                                </button>
                                            </>
                                        )}
                                    </div>
                                    {isHost && !isFinished && (
                                        <button
                                            className="btn btn-danger"
                                            onClick={handleEnd}
                                        >
                                            🏁 End Competition
                                        </button>
                                    )}
                                    {isFinished && (
                                        <button
                                            className="btn btn-outline-light"
                                            onClick={() => navigate('/competitions')}
                                        >
                                            Back to Competitions
                                        </button>
                                    )}
                                </div>

                            </div>
                        </div>
                    </div>
                </div>
            </div>
            <Footer />
        </div>
    );
}
