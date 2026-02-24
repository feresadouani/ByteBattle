import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

const API = 'http://localhost:3000';

export default function CompetitionLobby({ competition, onLeave }) {
    const navigate = useNavigate();
    const [currentComp, setCurrentComp] = useState(competition);
    const [error, setError] = useState('');
    const [copied, setCopied] = useState(false);

    const isHost = currentComp.hostId === currentComp.participants[0]; // Simplified check
    const canStart = currentComp.participants.length === 2 && currentComp.status === 'WAITING';

    const copyJoinCode = () => {
        navigator.clipboard.writeText(currentComp.joinCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    // POLLING: Check for changes in the lobby every 3 seconds
    useEffect(() => {
        const interval = setInterval(async () => {
            try {
                const { data } = await axios.get(`${API}/competitions/code/${currentComp.joinCode}`, {
                    withCredentials: true
                });
                setCurrentComp(data);

                // If competition started, navigate to battle arena
                if (data.status === 'IN_PROGRESS') {
                    navigate(`/battle/${data._id}`);
                }
            } catch (err) {
                console.error('Polling error:', err);
            }
        }, 3000);

        return () => clearInterval(interval);
    }, [currentComp.joinCode, navigate]);


    const handleStart = async () => {
        try {
            const { data } = await axios.post(
                `${API}/competitions/${currentComp._id}/start`,
                {},
                { withCredentials: true }
            );
            setCurrentComp(data);
            // Navigate to battle arena
            navigate(`/battle/${currentComp._id}`);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to start competition');
        }
    };

    const getDifficultyColor = (difficulty) => {
        switch (difficulty) {
            case 'EASY': return '#4CAF50';
            case 'MEDIUM': return '#FF9800';
            case 'HARD': return '#F44336';
            default: return '#9E9E9E';
        }
    };

    return (
        <div className="container py-5">
            <div className="row justify-content-center">
                <div className="col-lg-8">
                    <div className="card" style={{ backgroundColor: '#1a1a2e', color: 'white', border: '2px solid #4a4a6e' }}>
                        <div className="card-header text-center" style={{ backgroundColor: '#2a2a3e', borderBottom: '2px solid #4a4a6e' }}>
                            <h3>{currentComp.name}</h3>
                            <span className="badge badge-pill" style={{ backgroundColor: getDifficultyColor(currentComp.difficulty), fontSize: '14px' }}>
                                {currentComp.difficulty}
                            </span>
                        </div>
                        <div className="card-body">
                            {error && <div className="alert alert-danger">{error}</div>}

                            {/* Join Code Display */}
                            <div className="text-center mb-4">
                                <h5>Join Code</h5>
                                <div className="d-flex justify-content-center align-items-center">
                                    <div
                                        className="join-code-display px-4 py-3 mx-2"
                                        style={{
                                            backgroundColor: '#2a2a3e',
                                            border: '3px solid #6c63ff',
                                            borderRadius: '10px',
                                            fontSize: '48px',
                                            fontWeight: 'bold',
                                            letterSpacing: '10px',
                                            fontFamily: 'monospace'
                                        }}
                                    >
                                        {currentComp.joinCode}
                                    </div>
                                    <button
                                        className="btn btn-outline-light btn-sm ml-2"
                                        onClick={copyJoinCode}
                                    >
                                        {copied ? '✓ Copied!' : '📋 Copy'}
                                    </button>
                                </div>
                            </div>

                            {/* Competition Details */}
                            <div className="row mb-4">
                                <div className="col-md-6">
                                    <p><strong>⏱️ Time Limit:</strong> {currentComp.timeLimit} minutes</p>
                                    <p><strong>💻 Language:</strong> {currentComp.language}</p>
                                </div>
                                <div className="col-md-6">
                                    <p><strong>📝 Test Cases:</strong> {currentComp.testCases.length}</p>
                                    <p><strong>👥 Players:</strong> {currentComp.participants.length}/2</p>
                                </div>
                            </div>

                            {/* Problem Statement Preview */}
                            <div className="mb-4">
                                <h6>Problem Statement:</h6>
                                <div
                                    className="p-3"
                                    style={{
                                        backgroundColor: '#2a2a3e',
                                        borderRadius: '5px',
                                        maxHeight: '150px',
                                        overflowY: 'auto'
                                    }}
                                >
                                    {currentComp.problemStatement}
                                </div>
                            </div>

                            {/* Participants List */}
                            <div className="mb-4">
                                <h6>Participants:</h6>
                                <div className="row">
                                    {currentComp.participants.map((participantId, index) => (
                                        <div key={participantId} className="col-md-6 mb-2">
                                            <div
                                                className="p-3 text-center"
                                                style={{
                                                    backgroundColor: '#2a2a3e',
                                                    borderRadius: '5px',
                                                    border: index === 0 ? '2px solid #FFD700' : '1px solid #4a4a6e'
                                                }}
                                            >
                                                <strong>{index === 0 ? '👑 Host' : '🎮 Player 2'}</strong>
                                                <br />
                                                <small>{participantId}</small>
                                            </div>
                                        </div>
                                    ))}
                                    {currentComp.participants.length < 2 && (
                                        <div className="col-md-6 mb-2">
                                            <div
                                                className="p-3 text-center"
                                                style={{
                                                    backgroundColor: '#2a2a3e',
                                                    borderRadius: '5px',
                                                    border: '2px dashed #4a4a6e'
                                                }}
                                            >
                                                <strong>Waiting for opponent...</strong>
                                                <br />
                                                <small className="text-muted">Share the join code!</small>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="text-center">
                                {isHost && (
                                    <button
                                        className="btn btn_1 btn-lg mr-3"
                                        onClick={handleStart}
                                        disabled={!canStart}
                                    >
                                        {canStart ? '🚀 Start Battle!' : '⏳ Waiting for opponent...'}
                                    </button>
                                )}
                                <button
                                    className="btn btn-outline-danger btn-lg"
                                    onClick={onLeave}
                                >
                                    Leave Lobby
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
