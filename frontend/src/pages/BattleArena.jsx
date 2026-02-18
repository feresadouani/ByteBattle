import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import Header from '../components/Header';
import Footer from '../components/Footer';

const API = 'http://localhost:3000';

export default function BattleArena() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const [competition, setCompetition] = useState(null);
    const [solution, setSolution] = useState('');
    const [message, setMessage] = useState('');
    const [timeRemaining, setTimeRemaining] = useState(null);
    const [loading, setLoading] = useState(true);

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
            setMessage('Solution submitted successfully!');
        } catch (error) {
            setMessage('Error: ' + (error.response?.data?.message || error.message));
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

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const getMyScore = () => {
        const myScore = competition?.scores?.find(s => s.userId === user?.id);
        return myScore?.score || 0;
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
                            <div className="card-body d-flex flex-column">
                                <textarea
                                    className="form-control flex-grow-1"
                                    value={solution}
                                    onChange={(e) => setSolution(e.target.value)}
                                    placeholder="Write your solution here..."
                                    disabled={isFinished}
                                    style={{
                                        backgroundColor: '#0d1117',
                                        color: '#c9d1d9',
                                        border: '1px solid #4a4a6e',
                                        fontFamily: 'monospace',
                                        fontSize: '14px',
                                        resize: 'none',
                                    }}
                                />

                                {message && (
                                    <div className={`alert mt-3 mb-0 ${message.includes('Error') ? 'alert-danger' : 'alert-success'}`}>
                                        {message}
                                    </div>
                                )}

                                <div className="mt-3 d-flex justify-content-between">
                                    <button
                                        className="btn btn_1"
                                        onClick={handleSubmit}
                                        disabled={isFinished}
                                    >
                                        🚀 Submit Solution
                                    </button>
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
