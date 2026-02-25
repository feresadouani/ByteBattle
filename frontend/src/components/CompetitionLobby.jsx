import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { QRCodeSVG } from 'qrcode.react';
import { API_BASE_URL } from '../config/api';
import './CompetitionLobby.css';

const API = API_BASE_URL;

export default function CompetitionLobby({ competition: initialCompetition, currentUserId, onLeave }) {
    const navigate = useNavigate();
    const [lobby, setLobby] = useState(null); // { competition, participants }
    const [error, setError] = useState('');
    const [copiedCode, setCopiedCode] = useState(false);
    const [copiedLink, setCopiedLink] = useState(false);
    const [showQR, setShowQR] = useState(false);
    const [readyLoading, setReadyLoading] = useState(false);
    const [leaveLoading, setLeaveLoading] = useState(false);
    const [kickLoading, setKickLoading] = useState(null); // userId being kicked
    const [openDropdownId, setOpenDropdownId] = useState(null); // userId for which actions dropdown is open

    const comp = lobby?.competition || initialCompetition;
    const participants = lobby?.participants || [];
    const isHost = comp.hostId === currentUserId;
    const maxP = comp.maxParticipants ?? 2;
    const everyoneReady = participants.length >= 2 && participants.every((p) => p.ready);
    const canStart = comp.participants?.length >= 2 && comp.status === 'WAITING' && everyoneReady;
    const myParticipant = participants.find((p) => p.userId === currentUserId);
    const amReady = myParticipant?.ready ?? false;

    const joinLink = typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}?code=${comp.joinCode}` : '';

    const copyJoinCode = () => {
        navigator.clipboard.writeText(comp.joinCode);
        setCopiedCode(true);
        setTimeout(() => setCopiedCode(false), 2000);
    };

    const copyLink = () => {
        navigator.clipboard.writeText(joinLink);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2000);
    };

    const fetchLobby = async () => {
        if (!comp._id) return;
        try {
            const { data } = await axios.get(`${API}/competitions/${comp._id}/lobby`, {
                withCredentials: true,
            });
            setLobby(data);
            // If current user is no longer in participants (e.g. was kicked), leave lobby
            if (currentUserId && data.competition?.participants && !data.competition.participants.includes(currentUserId)) {
                onLeave();
            }
        } catch (err) {
            console.error('Lobby fetch error:', err);
        }
    };

    useEffect(() => {
        fetchLobby();
    }, [comp._id]);

    useEffect(() => {
        const interval = setInterval(fetchLobby, 2500);
        return () => clearInterval(interval);
    }, [comp._id]);

    useEffect(() => {
        if (comp?.status === 'IN_PROGRESS') {
            navigate(`/battle/${comp._id}`);
        }
    }, [comp?.status, comp?._id, navigate]);

    const handleSetReady = async () => {
        setReadyLoading(true);
        setError('');
        try {
            await axios.patch(
                `${API}/competitions/${comp._id}/ready`,
                { ready: !amReady },
                { withCredentials: true }
            );
            await fetchLobby();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to update ready status');
        } finally {
            setReadyLoading(false);
        }
    };

    const handleLeave = async () => {
        setLeaveLoading(true);
        setError('');
        try {
            await axios.post(`${API}/competitions/${comp._id}/leave`, {}, { withCredentials: true });
            onLeave();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to leave lobby');
        } finally {
            setLeaveLoading(false);
        }
    };

    const handleKick = async (targetUserId) => {
        setKickLoading(targetUserId);
        setError('');
        try {
            await axios.post(
                `${API}/competitions/${comp._id}/kick`,
                { userId: targetUserId },
                { withCredentials: true }
            );
            await fetchLobby();
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to kick');
        } finally {
            setKickLoading(null);
        }
    };

    const handleStart = async () => {
        try {
            const { data } = await axios.post(
                `${API}/competitions/${comp._id}/start`,
                {},
                { withCredentials: true }
            );
            navigate(`/battle/${data._id}`);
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

    const displayName = (p) => [p.firstname, p.lastname].filter(Boolean).join(' ') || p.email || p.userId;

    return (
        <div className="container py-5">
            <div className="row justify-content-center">
                <div className="col-lg-8">
                    <div className="card lobby-card">
                        <div className="card-header text-center lobby-card-header">
                            <h3>{comp.name}</h3>
                            <span className="badge badge-pill lobby-difficulty-badge" style={{ backgroundColor: getDifficultyColor(comp.difficulty) }}>
                                {comp.difficulty}
                            </span>
                        </div>
                        <div className="card-body">
                            {error && <div className="alert alert-danger">{error}</div>}

                            {/* Share: Code, Link, QR */}
                            <div className="text-center mb-4">
                                <h5 className="mb-3">Invite others</h5>
                                <div className="px-4 py-3 mx-auto mb-3 lobby-join-code">
                                    {comp.joinCode}
                                </div>
                                <div className="d-flex flex-wrap justify-content-center gap-2 mb-3">
                                    <button
                                        type="button"
                                        className={`btn btn-sm lobby-btn-share ${copiedCode ? 'lobby-btn-share-copied' : 'lobby-btn-share-default'}`}
                                        onClick={copyJoinCode}
                                    >
                                        {copiedCode ? '✓ Copied!' : '📋 Copy code'}
                                    </button>
                                    <button
                                        type="button"
                                        className={`btn btn-sm lobby-btn-share ${copiedLink ? 'lobby-btn-share-copied' : 'lobby-btn-share-default'}`}
                                        onClick={copyLink}
                                    >
                                        {copiedLink ? '✓ Link copied!' : '🔗 Copy link'}
                                    </button>
                                    <button
                                        type="button"
                                        className={`btn btn-sm lobby-btn-share lobby-btn-share-qr ${showQR ? 'active' : ''}`}
                                        onClick={() => setShowQR(!showQR)}
                                    >
                                        {showQR ? '🙈 Hide QR' : '📱 Show QR code'}
                                    </button>
                                </div>
                                {showQR && (
                                    <div className="mt-3 mx-auto lobby-qr-container">
                                        <p className="mb-2 text-dark fw-bold lobby-qr-title">Scan to join</p>
                                        <QRCodeSVG value={joinLink} size={200} level="M" includeMargin />
                                    </div>
                                )}
                            </div>

                            {/* Competition details */}
                            <div className="row mb-4">
                                <div className="col-md-6">
                                    <p><strong>Time limit:</strong> {comp.timeLimit} min</p>
                                    <p><strong>Language:</strong> {comp.language}</p>
                                </div>
                                <div className="col-md-6">
                                    <p><strong>Test cases:</strong> {comp.testCases?.length ?? 0}</p>
                                    <p><strong>Players:</strong> {comp.participants?.length ?? 0}{maxP > 0 ? ` / ${maxP}` : ''}</p>
                                </div>
                            </div>

                            {/* Problem preview */}
                            <div className="mb-4">
                                <h6>Problem</h6>
                                <div className="p-3 lobby-problem-box">
                                    {comp.problemStatement}
                                </div>
                            </div>

                            {/* Participants + ready */}
                            <div className="mb-4">
                                <h6>In lobby</h6>
                                <div className="row">
                                    {participants.length > 0 ? (
                                        participants.map((p) => (
                                            <div key={p.userId} className="col-md-6 col-lg-4 mb-2">
                                                <div className={`p-3 text-center position-relative lobby-participant-card ${p.isHost ? 'is-host' : ''}`}>
                                                    {isHost && !p.isHost && (
                                                        <div className="position-absolute lobby-participant-actions">
                                                            <button
                                                                type="button"
                                                                className="btn btn-sm lobby-dropdown-trigger"
                                                                onClick={() => setOpenDropdownId(openDropdownId === p.userId ? null : p.userId)}
                                                                aria-haspopup="true"
                                                                aria-expanded={openDropdownId === p.userId}
                                                            >
                                                                ⋮
                                                            </button>
                                                            {openDropdownId === p.userId && (
                                                                <>
                                                                    <div
                                                                        className="position-fixed lobby-dropdown-overlay"
                                                                        onClick={() => setOpenDropdownId(null)}
                                                                        aria-hidden="true"
                                                                    />
                                                                    <div className="dropdown-menu show lobby-dropdown-menu">
                                                                        <button
                                                                            type="button"
                                                                            className="dropdown-item lobby-dropdown-item-kick"
                                                                            onClick={() => {
                                                                                handleKick(p.userId);
                                                                                setOpenDropdownId(null);
                                                                            }}
                                                                            disabled={kickLoading != null}
                                                                        >
                                                                            {kickLoading === p.userId ? '…' : 'Kick from lobby'}
                                                                        </button>
                                                                    </div>
                                                                </>
                                                            )}
                                                        </div>
                                                    )}
                                                    <strong>{p.isHost ? '👑 Host' : '🎮'} {displayName(p)}</strong>
                                                    <br />
                                                    <span className={`badge ${p.ready ? 'lobby-badge-ready' : 'lobby-badge-not-ready'}`}>
                                                        {p.ready ? 'Ready' : 'Not ready'}
                                                    </span>
                                                </div>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="col-12">
                                            <div className="p-3 text-center lobby-slot-placeholder">
                                                Loading…
                                            </div>
                                        </div>
                                    )}
                                    {maxP > 0 && (comp.participants?.length ?? 0) < maxP && (
                                        <div className="col-md-6 col-lg-4 mb-2">
                                            <div className="p-3 text-center lobby-slot-placeholder">
                                                <strong>Waiting for players…</strong>
                                                <br />
                                                <small className="text-muted">Share code or link</small>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Ready button (for current user) */}
                            {myParticipant && (
                                <div className="text-center mb-3">
                                    <button
                                        type="button"
                                        className={amReady ? 'btn btn-secondary' : 'btn btn-success'}
                                        onClick={handleSetReady}
                                        disabled={readyLoading}
                                    >
                                        {readyLoading ? '…' : amReady ? "I'm not ready" : "I'm ready"}
                                    </button>
                                </div>
                            )}

                            {/* Actions */}
                            <div className="text-center">
                                {isHost && (
                                    <button
                                        className="btn btn_1 btn-lg mr-3"
                                        onClick={handleStart}
                                        disabled={!canStart}
                                        title={!everyoneReady && participants.length >= 2 ? 'Everyone must be ready' : ''}
                                    >
                                        {canStart
                                            ? 'Start battle'
                                            : comp.participants?.length < 2
                                                ? 'Waiting for at least 2 players…'
                                                : 'Waiting for everyone to be ready…'}
                                    </button>
                                )}
                                <button
                                    className="btn btn-outline-danger btn-lg"
                                    onClick={handleLeave}
                                    disabled={leaveLoading}
                                >
                                    {leaveLoading ? 'Leaving…' : 'Leave lobby'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
