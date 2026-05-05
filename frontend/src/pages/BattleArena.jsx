import { useState, useEffect, Fragment, useMemo, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Editor } from '@monaco-editor/react';
import { useAuth } from '../context/AuthContext';

import { io } from 'socket.io-client';

import Header from '../components/Header';
import Footer from '../components/Footer';

import { API_BASE_URL } from '../config/api';
import './BattleArena.css';

const API = API_BASE_URL;
const ACTIVE_COMPETITION_KEY = 'loc_active_competition_id';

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

export default function BattleArena() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const myUserId = String(user?._id || user?.id || '');
    const [competition, setCompetition] = useState(null);
    const [solution, setSolution] = useState('');
    const lastReceivedCodeRef = useRef(''); // Tracks code from sockets to prevent emit loops
    const [message, setMessage] = useState('');
    /** True after we submitted and the battle is still IN_PROGRESS (waiting for other duelist / team). */
    const [submittedWaiting, setSubmittedWaiting] = useState(false);
    const [timeRemaining, setTimeRemaining] = useState(null);
    const [loading, setLoading] = useState(true);
    const [hint, setHint] = useState('');
    const [hintLoading, setHintLoading] = useState(false);
    const [cheatAlert, setCheatAlert] = useState(null); // { reason: string } | null
    const [runInput, setRunInput] = useState('');
    const [runOutput, setRunOutput] = useState(null);
    const [runLoading, setRunLoading] = useState(false);
    const [showGiveUpModal, setShowGiveUpModal] = useState(false);

    const socketRef = useRef(null);
    const editorContainerRef = useRef(null);
    const cheatForfeitInFlight = useRef(false);
    const [emotes, setEmotes] = useState([]); // { id, fromUserId, text, ts }
    const [emoteCooldownMs, setEmoteCooldownMs] = useState(0);
    const [battleChatMessages, setBattleChatMessages] = useState([]);
    const [battleChatInput, setBattleChatInput] = useState('');
    const [unreadChat, setUnreadChat] = useState(0);
    const battleChatEndRef = useRef(null);
    const battleChatMsgsRef = useRef(null);

    const EMOTE_OPTIONS = useMemo(
        () => ['GOOD LUCK', 'I WILL WIN', 'NICE TRY', 'GG', 'WELL PLAYED', 'WOW', 'LOL', 'HURRY UP', 'RESPECT'],
        [],
    );
    const gaveUpRef = useRef(false);
    const inProgressRef = useRef(false);

    useEffect(() => {
        setSolution('');
        lastReceivedCodeRef.current = '';
        loadCompetition();
        gaveUpRef.current = false;
        setSubmittedWaiting(false);
    }, [id]);

    useEffect(() => {
        cheatForfeitInFlight.current = false;
    }, [id]);

    useEffect(() => {
        setBattleChatMessages([]);
        setBattleChatInput('');
    }, [id]);

    const myTeam = useMemo(() => {
        if (!competition?.teams) return null;
        for (const [teamName, playerIds] of Object.entries(competition.teams)) {
            if (playerIds.includes(myUserId)) {
                return playerIds;
            }
        }
        return null;
    }, [competition, myUserId]);

    const myTeammateId = useMemo(() => {
        if (!myTeam) return null;
        return myTeam.find(uid => String(uid) !== myUserId) || null;
    }, [myTeam, myUserId]);

    const myTeammateIdRef = useRef(null);
    useEffect(() => {
        myTeammateIdRef.current = myTeammateId;
    }, [myTeammateId]);

    // Socket.io emotes channel (per competition)
    useEffect(() => {
        if (!id || !myUserId) return;

        const socket = io(`${API}/competition`, {
            transports: ['websocket'],
            withCredentials: true,
        });
        socketRef.current = socket;

        socket.on('connect', () => {
            socket.emit('join_competition', { competitionId: id, userId: myUserId });
        });

        socket.on('emote', (payload) => {
            if (!payload || String(payload.competitionId) !== String(id)) return;
            const item = {
                id: `${payload.ts || Date.now()}-${Math.random().toString(16).slice(2)}`,
                fromUserId: String(payload.fromUserId || ''),
                text: String(payload.text || ''),
                ts: Number(payload.ts || Date.now()),
            };
            setEmotes((prev) => [...prev, item].slice(-8));

            // Auto-expire after a few seconds for a clean UI.
            setTimeout(() => {
                setEmotes((prev) => prev.filter((e) => e.id !== item.id));
            }, 4000);
        });

        socket.on('teammate_code_update', (payload) => {
            if (myTeammateIdRef.current && String(payload.userId) === String(myTeammateIdRef.current)) {
                // Ignore if it's the exact same code we already have
                if (payload.code !== undefined) {
                    lastReceivedCodeRef.current = payload.code;
                    setSolution(payload.code);
                }
            }
        });

        socket.on('battle_chat_message', (payload) => {
            if (!payload?.text || String(payload.competitionId) !== String(id)) return;
            setBattleChatMessages((prev) => [...prev.slice(-199), payload]);
        });

        return () => {
            try {
                socket.disconnect();
            } catch {
                // ignore
            }
            socketRef.current = null;
        };
    }, [id, myUserId]);

    const sendEmote = (text) => {
        const socket = socketRef.current;
        if (!socket || !socket.connected) return;
        if (emoteCooldownMs > 0) return;

        // Start local cooldown immediately (prevents spam + shows countdown).
        setEmoteCooldownMs(2000);
        socket.emit('send_emote', { competitionId: id, userId: myUserId, text });
    };

    const sendBattleChat = useCallback(() => {
        const text = battleChatInput.trim();
        if (!text || !socketRef.current?.connected || !id || !myUserId) return;
        const senderName = user
            ? (`${user.firstname || ''} ${user.lastname || ''}`.trim() || user.email || 'Player')
            : 'You';
        socketRef.current.emit('battle_chat', {
            competitionId: id,
            userId: myUserId,
            text,
            senderName,
        });
        setBattleChatInput('');
    }, [battleChatInput, id, myUserId, user]);

    useEffect(() => {
        if (battleChatMessages.length === 0) return;
        const el = battleChatMsgsRef.current;
        if (!el) return;
        const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        if (atBottom) {
            el.scrollTop = el.scrollHeight;
        } else {
            setUnreadChat((n) => n + 1);
        }
    }, [battleChatMessages]);

    const handleChatScroll = useCallback(() => {
        const el = battleChatMsgsRef.current;
        if (!el) return;
        const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
        if (atBottom) setUnreadChat(0);
    }, []);

    useEffect(() => {
        if (emoteCooldownMs <= 0) return;
        const t = setInterval(() => {
            setEmoteCooldownMs((ms) => Math.max(0, ms - 100));
        }, 100);
        return () => clearInterval(t);
    }, [emoteCooldownMs]);

    inProgressRef.current = competition?.status === 'IN_PROGRESS';

    // Emit code updates to teammate
    useEffect(() => {
        // Only emit if the change came from ME (not echoed from a teammate socket event)
        if (solution !== lastReceivedCodeRef.current) {
            if (socketRef.current?.connected && id && myUserId && myTeammateIdRef.current) {
                socketRef.current.emit('code_update', { competitionId: id, userId: myUserId, code: solution });
            }
        }
    }, [solution, id, myUserId]);



    // If user navigates away from battle page (e.g. clicks another route), count as give-up
    useEffect(() => {
        const compId = id;
        return () => {
            if (inProgressRef.current && !gaveUpRef.current && compId) {
                axios.post(`${API}/competitions/${compId}/give-up`, {}, { withCredentials: true }).catch(() => { });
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

    // POLLING: Refresh battle state (opponent submit / FINISHED) — not only on FINISHED
    useEffect(() => {
        if (competition && competition.status === 'IN_PROGRESS') {
            const interval = setInterval(async () => {
                try {
                    const { data } = await axios.get(`${API}/competitions/${id}`, {
                        withCredentials: true
                    });
                    setCompetition(data);
                } catch (err) {
                    console.error('Battle polling error:', err);
                }
            }, 3000);
            return () => clearInterval(interval);
        }
    }, [competition, id]);


    const loadCompetition = async () => {
        try {
            const { data } = await axios.get(`${API}/competitions/${id}`, {
                withCredentials: true,
            });
            setCompetition(data);
            if (data?.status === 'IN_PROGRESS' && data?._id) {
                sessionStorage.setItem(ACTIVE_COMPETITION_KEY, String(data._id));
            } else {
                sessionStorage.removeItem(ACTIVE_COMPETITION_KEY);
            }
            setLoading(false);
        } catch (error) {
            sessionStorage.removeItem(ACTIVE_COMPETITION_KEY);
            setMessage('Error loading competition: ' + (error.response?.data?.message || error.message));
            setLoading(false);
        }
    };

    useEffect(() => {
        if (!competition) return;
        if (competition.status === 'IN_PROGRESS' && competition._id) {
            sessionStorage.setItem(ACTIVE_COMPETITION_KEY, String(competition._id));
            return;
        }
        sessionStorage.removeItem(ACTIVE_COMPETITION_KEY);
    }, [competition]);

    useEffect(() => {
        if (!competition || !myUserId) return;
        if (competition.status === 'FINISHED') {
            setSubmittedWaiting(false);
        } else {
            const iSubmitted = competition.scores?.some((s) => String(s.userId) === myUserId);
            setSubmittedWaiting(!!iSubmitted);
        }

        let submitted = '';
        const myScore = competition.scores?.find((s) => String(s.userId) === myUserId);
        if (typeof myScore?.solution === 'string' && myScore.solution.trim()) {
            submitted = myScore.solution;
        } else if (myTeam?.length) {
            const teamScore = competition.scores?.find((s) =>
                myTeam.some((tid) => String(tid) === String(s.userId)),
            );
            if (typeof teamScore?.solution === 'string' && teamScore.solution.trim()) {
                submitted = teamScore.solution;
            }
        }
        if (!submitted.trim()) return;

        if (competition.status === 'FINISHED') {
            setSolution(submitted);
            lastReceivedCodeRef.current = submitted;
            return;
        }

        setSolution((prev) => {
            if (prev.trim()) return prev;
            lastReceivedCodeRef.current = submitted;
            return submitted;
        });
    }, [competition, myUserId, myTeam]);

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
            if (data.status === 'FINISHED') {
                setSubmittedWaiting(false);
                setMessage('');
            } else {
                setSubmittedWaiting(true);
                setMessage('Solution submitted! Waiting for opponent to finish their ritual...');
            }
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
        setShowGiveUpModal(true);
    };

    const confirmGiveUp = async () => {
        setShowGiveUpModal(false);
        try {
            gaveUpRef.current = true;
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

    const giveUpAndLose = useCallback(
        async (reason) => {
            if (!id || competition?.status !== 'IN_PROGRESS' || cheatForfeitInFlight.current || gaveUpRef.current) return;
            gaveUpRef.current = true;
            cheatForfeitInFlight.current = true;

            // Determine if this is a cheat forfeit based on the reason
            const isCheatReason = [
                'Copy-paste is not allowed.',
                'Leaving the battle page is not allowed.',
            ].some(r => r === reason);

            try {
                const { data } = await axios.post(
                    `${API}/competitions/${id}/give-up`,
                    {
                        isCheat: isCheatReason,
                        reason: reason || 'Fair play violation.',
                    },
                    { withCredentials: true }
                );
                setCompetition(data);
                setCheatAlert({
                    reason: reason || 'Fair play violation.',
                    isCheat: isCheatReason,
                    competition: data,
                });
            } catch (error) {
                cheatForfeitInFlight.current = false;
                setMessage('Error: ' + (error.response?.data?.message || error.message));
                setCheatAlert({
                    reason: reason || 'Fair play violation.',
                    isCheat: isCheatReason,
                    competition: null,
                });
            }
        },
        [id, competition?.status]
    );

    useEffect(() => {
        if (!id || competition?.status !== 'IN_PROGRESS') return;

        const onVisibility = () => {
            if (document.visibilityState === 'hidden') {
                giveUpAndLose('Leaving the battle page is not allowed.');
            }
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => document.removeEventListener('visibilitychange', onVisibility);
    }, [id, competition?.status, giveUpAndLose]);

    const closeCheatAlertAndLeave = useCallback(() => {
        setCheatAlert(null);
        sessionStorage.removeItem(ACTIVE_COMPETITION_KEY);
        navigate('/competitions');
    }, [navigate]);

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const getMyScore = () => {
        const myScore = competition?.scores?.find(s => String(s.userId) === myUserId);
        return myScore?.score ?? 0;
    };

    const getMyFeedback = () => {
        const myScore = competition?.scores?.find(s => String(s.userId) === myUserId);
        return myScore?.feedback || null;
    };

    const getOpponentScore = () => {
        const opponentId = competition?.participants?.find(p => String(p) !== myUserId);
        const opponentScore = competition?.scores?.find(s => String(s.userId) === String(opponentId));
        return opponentScore?.score || 0;
    };

    const getMyRankResult = () => {
        if (!competition?.rankResults) return null;
        return competition.rankResults.find(r => String(r.userId) === myUserId) || null;
    };

    const getCheaterRankResult = () => {
        if (!competition?.isCheatForfeit || !competition?.rankResults) return null;
        // In a cheat forfeit, only the cheater has a rank result (the one who forfeited)
        const cheater = competition.rankResults.find(r => String(r.userId) === competition.forfeitBy);
        return cheater || null;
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

    const isHost = String(competition.hostId) === myUserId;
    const isFinished = competition.status === 'FINISHED';
    const participantDisplay = competition.participantDisplay || {};

    const firstNameOf = (uid) => {
        if (uid == null || uid === '') return null;
        const id = String(uid).trim();
        const p = participantDisplay[id];
        if (!p) return null;
        const fn = (p.firstname || '').trim();
        if (fn) return fn;
        const em = (p.email || '').trim();
        if (em.includes('@')) return em.split('@')[0];
        return null;
    };

    const verdictPlayerLabel = (uid) => {
        if (String(uid) === myUserId) return 'Vous';
        return firstNameOf(uid) || 'Adversaire';
    };

    const winnerFirstNameOrLabel = () => {
        if (!competition.winnerId) return null;
        return (
            firstNameOf(competition.winnerId) ||
            (competition.winnerName && String(competition.winnerName).split(/\s+/)[0]) ||
            null
        );
    };

    return (
        <div className="body_bg">
            <Header />

            {/* Give Up confirmation modal */}
            {showGiveUpModal && (
                <div
                    className="cheat-alert-overlay"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="giveup-modal-title"
                    onClick={(e) => { if (e.target === e.currentTarget) setShowGiveUpModal(false); }}
                >
                    <div className="cheat-alert-card" style={{ maxWidth: 420 }}>
                        <div className="cheat-alert-icon" aria-hidden="true" style={{ color: '#f59e0b' }}>
                            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                                <line x1="12" y1="9" x2="12" y2="13" />
                                <line x1="12" y1="17" x2="12.01" y2="17" />
                            </svg>
                        </div>
                        <h2 id="giveup-modal-title" className="cheat-alert-title" style={{ color: '#f59e0b' }}>Give Up?</h2>
                        <p className="cheat-alert-verdict" style={{ marginBottom: '8px' }}>
                            Are you sure you want to give up?
                        </p>
                        <p className="cheat-alert-verdict" style={{ fontSize: '0.9rem', color: 'rgba(200,205,220,0.7)', marginBottom: '28px' }}>
                            Your opponent will win by forfeit and you may lose ranking points.
                        </p>
                        <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
                            <button
                                type="button"
                                onClick={() => setShowGiveUpModal(false)}
                                style={{
                                    padding: '10px 28px',
                                    background: 'rgba(255,255,255,0.08)',
                                    border: '1px solid rgba(255,255,255,0.18)',
                                    color: '#e9effa',
                                    borderRadius: 0,
                                    fontFamily: '"Aclonica", sans-serif',
                                    fontWeight: 500,
                                    fontSize: 14,
                                    cursor: 'pointer',
                                    transition: 'background 0.2s',
                                    minWidth: 120,
                                }}
                                onMouseOver={e => e.currentTarget.style.background = 'rgba(255,255,255,0.14)'}
                                onMouseOut={e => e.currentTarget.style.background = 'rgba(255,255,255,0.08)'}
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={confirmGiveUp}
                                style={{
                                    padding: '10px 28px',
                                    backgroundImage: 'linear-gradient(to left, #ff0000 0%, #c6019a 51%, #ff0000 100%)',
                                    backgroundSize: '200% auto',
                                    border: 'none',
                                    color: '#fff',
                                    borderRadius: 0,
                                    fontFamily: '"Aclonica", sans-serif',
                                    fontWeight: 500,
                                    fontSize: 14,
                                    cursor: 'pointer',
                                    transition: 'background-position 0.4s ease, box-shadow 0.2s',
                                    boxShadow: '0 4px 18px rgba(198,1,154,0.35)',
                                    minWidth: 120,
                                }}
                                onMouseOver={e => { e.currentTarget.style.backgroundPosition = 'right center'; e.currentTarget.style.boxShadow = '0 6px 28px rgba(198,1,154,0.55)'; }}
                                onMouseOut={e => { e.currentTarget.style.backgroundPosition = ''; e.currentTarget.style.boxShadow = '0 4px 18px rgba(198,1,154,0.35)'; }}
                            >
                                Yes, Give Up
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Custom cheat alert modal */}
            {cheatAlert && (
                <div className="cheat-alert-overlay" role="alertdialog" aria-modal="true" aria-labelledby="cheat-alert-title" aria-describedby="cheat-alert-desc">
                    <div className="cheat-alert-card">
                        <div className="cheat-alert-icon" aria-hidden="true">
                            {cheatAlert.isCheat ? (
                                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <circle cx="12" cy="12" r="10" />
                                    <line x1="12" y1="8" x2="12" y2="12" />
                                    <line x1="12" y1="16" x2="12.01" y2="16" />
                                </svg>
                            ) : (
                                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <polyline points="23 6 20 3 20 6 17 3 17 6 14 3 14 10 21 10 14 17 21 17 14 24 21 24"></polyline>
                                </svg>
                            )}
                        </div>
                        <h2 id="cheat-alert-title" className="cheat-alert-title">
                            {cheatAlert.isCheat ? 'Fair Play Violation' : 'Battle Forfeited'}
                        </h2>
                        <p id="cheat-alert-desc" className="cheat-alert-message">{cheatAlert.reason}</p>

                        {/* Show different messages based on whether user is cheater or opponent */}
                        {cheatAlert.isCheat && String(competition?.forfeitBy) === myUserId ? (
                            <>
                                <p className="cheat-alert-verdict">
                                    {cheatAlert.competition?.isCheatForfeit
                                        ? '⚠️ You have been penalized for cheating.'
                                        : 'You lose this battle.'}
                                </p>
                                {cheatAlert.competition?.isCheatForfeit && getCheaterRankResult() && (
                                    <div className="cheat-rank-penalty p-3" style={{
                                        backgroundColor: '#3a1a1a',
                                        border: '2px solid #f44336',
                                        borderRadius: '8px',
                                        marginBottom: '16px'
                                    }}>
                                        <div className="text-center">
                                            <h4 className="h6" style={{ color: '#ef5350', marginBottom: '12px' }}>
                                                Rank Penalty Applied
                                            </h4>
                                            <div style={{ fontSize: '0.9rem', color: '#e0e0e0' }}>
                                                <div style={{ marginBottom: '8px' }}>
                                                    <strong>Previous Rank:</strong> {getCheaterRankResult().previousRank.rankName}
                                                    <span style={{ color: '#90caf9', marginLeft: '8px' }}>
                                                        ({getCheaterRankResult().previousRank.current_points} LP)
                                                    </span>
                                                </div>
                                                <div style={{ marginBottom: '12px' }}>
                                                    <strong>New Rank:</strong> {getCheaterRankResult().newRank.rankName}
                                                    <span style={{ color: '#ef5350', marginLeft: '8px' }}>
                                                        ({getCheaterRankResult().newRank.current_points} LP)
                                                    </span>
                                                </div>
                                                <div style={{
                                                    fontSize: '1.1rem',
                                                    fontWeight: 'bold',
                                                    color: '#ef5350'
                                                }}>
                                                    {getCheaterRankResult().pointsChange} LP Penalty
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </>
                        ) : cheatAlert.isCheat && String(competition?.forfeitBy) !== myUserId ? (
                            <p className="cheat-alert-verdict">
                                ✅ Your opponent was caught cheating. The match has been invalidated and no points were awarded.
                            </p>
                        ) : (
                            <p className="cheat-alert-verdict">
                                {String(competition?.winnerId) === myUserId
                                    ? '🎉 Your opponent gave up! You win by forfeit.'
                                    : 'You gave up. Your opponent wins by forfeit.'}
                            </p>
                        )}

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
                                        <span className="sr-only">Time remaining: </span>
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
                                                {!competition.winnerId
                                                    ? 'Draw'
                                                    : String(competition.winnerId) === myUserId
                                                        ? 'Victory !'
                                                        : `Victory of ${winnerFirstNameOrLabel() || 'the opponent'}`}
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

                <div className="row battle-arena-main-row">
                    {/* Problem Panel */}
                    <section className="col-md-4 d-flex flex-column" aria-labelledby="problem-heading">
                        <div className="card battle-panel battle-problem-card flex-grow-1" style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '2px solid #4a4a6e' }}>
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
                    <section className="col-md-8 d-flex flex-column" aria-labelledby="solution-heading">
                        <div
                            className="card battle-panel battle-solution-card flex-grow-1"
                            style={{ backgroundColor: '#1a1a2e', color: '#fff', border: '2px solid #4a4a6e' }}
                        >
                            <div className="card-header flex-shrink-0" style={{ backgroundColor: '#2a2a3e', borderBottom: '2px solid #4a4a6e' }}>
                                <h2 id="solution-heading" className="h5 mb-0">Your Solution</h2>
                            </div>
                            <div
                                ref={editorContainerRef}
                                className="card-body d-flex flex-column p-0 battle-editor-body"
                                onPaste={!isFinished ? (e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    giveUpAndLose('Copy-paste is not allowed.');
                                } : undefined}
                            >
                                {myTeammateId && (
                                    <div className="px-3 py-2 d-flex justify-content-between flex-shrink-0" style={{ backgroundColor: '#1e1e2d', fontWeight: 'bold', color: '#00e676', borderBottom: '1px solid #4a4a6e' }}>
                                        <span>👥 Live Co-Editing Mode</span>
                                        <span className="text-muted small">You and your teammate share this editor</span>
                                    </div>
                                )}
                                <div className="battle-monaco-host">
                                    <Editor
                                        height="100%"
                                        defaultLanguage={toMonacoLanguage(competition.language)}
                                        language={toMonacoLanguage(competition.language)}
                                        theme="vs-dark"
                                        value={solution}
                                        onChange={(value) => setSolution(value)}
                                        options={{
                                            fontSize: 14,
                                            minimap: { enabled: false },
                                            scrollBeyondLastLine: false,
                                            automaticLayout: true,
                                            readOnly: isFinished || submittedWaiting
                                        }}
                                    />
                                </div>

                                {submittedWaiting && !isFinished && (
                                    <div className="position-absolute w-100 h-100 d-flex flex-column align-items-center justify-content-center" style={{ top: 0, left: 0, backgroundColor: 'rgba(13, 17, 23, 0.8)', zIndex: 10, backdropFilter: 'blur(2px)' }} role="status" aria-live="polite">
                                        <div className="spinner-border text-info mb-3" aria-hidden="true"></div>
                                        <h3 className="h4 text-white">Transmitting Data...</h3>
                                        <p className="text-info">Waiting for your opponent to complete their logic sequence.</p>
                                    </div>
                                )}
                            </div>

                            <div className="card-footer battle-results-footer">
                                {!isFinished && (
                                    <>
                                        <div className="battle-emote-stage" aria-live="polite" aria-relevant="additions">
                                            {emotes.map((e) => {
                                                const mine = String(e.fromUserId) === myUserId;
                                                return (
                                                    <div
                                                        key={e.id}
                                                        className={`battle-emote-toast ${mine ? 'battle-emote-toast--me' : 'battle-emote-toast--them'}`}
                                                    >
                                                        <span className={`battle-emote-tag ${mine ? 'battle-emote-tag--me' : 'battle-emote-tag--them'}`}>{mine ? 'YOU' : 'RIVAL'}</span>
                                                        <span className="battle-emote-toast-text">{e.text}</span>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        <div className="battle-emotes-picker" aria-label="Emote picker">
                                            {EMOTE_OPTIONS.map((label) => (
                                                <button
                                                    key={label}
                                                    type="button"
                                                    className="btn btn-outline-info btn-sm battle-emote-btn"
                                                    onClick={() => sendEmote(label)}
                                                    disabled={emoteCooldownMs > 0}
                                                >
                                                    {label}
                                                </button>
                                            ))}

                                            <div className="battle-emote-cooldown" aria-live="polite">
                                                {emoteCooldownMs > 0 ? `Cooldown: ${Math.ceil(emoteCooldownMs / 1000)}s` : ''}
                                            </div>
                                        </div>
                                    </>
                                )}

                                {isFinished && competition.aiVerdict && (
                                    <div className="battle-ai-verdict" role="status" aria-live="polite">
                                        <h3 className="battle-ai-verdict__title">Battle Result</h3>
                                        <p className="battle-ai-verdict__text">
                                            {competition.aiVerdict.split('<@').map((part, i) => {
                                                if (i === 0) return <Fragment key={i}>{part}</Fragment>;
                                                const [userId, ...rest] = part.split('>');
                                                return (
                                                    <Fragment key={i}>
                                                        <span className="battle-verdict-badge">
                                                            {verdictPlayerLabel(userId)}
                                                        </span>
                                                        {rest.join('>')}
                                                    </Fragment>
                                                );
                                            })}
                                        </p>
                                        <div className="battle-ai-verdict__meta">
                                            {competition.winnerId ? (
                                                <span className="badge badge-success battle-ai-verdict__winner-pill">
                                                    Gagnant :{' '}
                                                    {winnerFirstNameOrLabel() ||
                                                        competition.winnerName?.trim() ||
                                                        `Joueur …${String(competition.winnerId).slice(-6).toUpperCase()}`}
                                                </span>
                                            ) : (
                                                <span className="badge badge-secondary battle-ai-verdict__winner-pill">Match nul</span>
                                            )}
                                            {competition.winnerId && String(competition.winnerId) === myUserId && (
                                                <span className="battle-ai-verdict__xp">+100 XP</span>
                                            )}
                                        </div>
                                    </div>
                                )}
                                {getMyFeedback() && (
                                    <div className="alert mb-3 alert-info" style={{ backgroundColor: '#1e2a3a', border: '1px solid #00cfd5', color: '#e0e0e0' }}>
                                        <strong>🤖 AI correction:</strong> {getMyFeedback()}
                                    </div>
                                )}
                                {isFinished && getMyRankResult() && (
                                    <div className="battle-rank-result mb-3 p-4 rounded" style={{
                                        backgroundColor: getMyRankResult().rankChanged === 'up' ? '#1a3a1a' : getMyRankResult().rankChanged === 'down' ? '#3a1a1a' : '#1a1a2e',
                                        border: getMyRankResult().rankChanged === 'up' ? '2px solid #4caf50' : getMyRankResult().rankChanged === 'down' ? '2px solid #f44336' : '2px solid #4a4a6e',
                                        color: '#e0e0e0'
                                    }}>
                                        <div className="text-center mb-3">
                                            <h3 className="h5 mb-2" style={{
                                                color: getMyRankResult().rankChanged === 'up' ? '#81c784' : getMyRankResult().rankChanged === 'down' ? '#ef5350' : '#90caf9'
                                            }}>
                                                {getMyRankResult().rankChanged === 'up' && 'PROMOTED '}
                                                {getMyRankResult().rankChanged === 'down' && 'DEMOTED '}

                                                {getMyRankResult().rankChanged === 'up' && ' '}
                                            </h3>
                                            <p className="mb-3 small text-muted">{getMyRankResult().language}</p>
                                        </div>

                                        <div className="row align-items-center">
                                            <div className="col-6 text-center">
                                                <div className="small text-muted mb-1">From</div>
                                                <div className="mb-2">
                                                    <span className="badge" style={{
                                                        backgroundColor: '#4a4a6e',
                                                        padding: '8px 12px',
                                                        fontSize: '0.95rem'
                                                    }}>
                                                        {getMyRankResult().previousRank.rankName}
                                                    </span>
                                                </div>
                                                <div className="small" style={{ color: '#b0bec5' }}>
                                                    {getMyRankResult().previousRank.current_points} LP
                                                </div>
                                            </div>

                                            <div className="col-6 text-center">
                                                <div className="small text-muted mb-1">To</div>
                                                <div className="mb-2">
                                                    <span className="badge" style={{
                                                        backgroundColor: getMyRankResult().rankChanged === 'up' ? '#2e7d32' : getMyRankResult().rankChanged === 'down' ? '#c62828' : '#1565c0',
                                                        padding: '8px 12px',
                                                        fontSize: '0.95rem',
                                                        fontWeight: 'bold'
                                                    }}>
                                                        {getMyRankResult().newRank.rankName}
                                                    </span>
                                                </div>
                                                <div className="small" style={{
                                                    color: getMyRankResult().rankChanged === 'up' ? '#81c784' : getMyRankResult().rankChanged === 'down' ? '#ef5350' : '#64b5f6'
                                                }}>
                                                    {getMyRankResult().newRank.current_points} LP
                                                </div>
                                            </div>
                                        </div>

                                        <div className="mt-3 pt-3 text-center" style={{ borderTop: '1px solid rgba(255,255,255,0.1)' }}>
                                            <span className="h6" style={{
                                                color: getMyRankResult().pointsChange > 0 ? '#81c784' : '#ef5350'
                                            }}>
                                                {getMyRankResult().pointsChange > 0 ? '+' : ''}{getMyRankResult().pointsChange} LP
                                            </span>
                                        </div>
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
                                        <label className="form-label small text-muted mb-1">Test Input (optional)</label>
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
                                                <pre className="mb-0 mt-1 p-2 rounded small" style={{ backgroundColor: '#0d1117', color: '#c9d1d9', overflow: 'auto', maxHeight: '120px' }}>{runOutput.stdout || '(empty)'}</pre>
                                            </div>
                                        )}
                                        {runOutput.stderr && (
                                            <div className="mt-2">
                                                <span className="text-muted small">Stderr:</span>
                                                <pre className="mb-0 mt-1 p-2 rounded small text-warning" style={{ backgroundColor: '#0d1117', overflow: 'auto', maxHeight: '120px' }}>{runOutput.stderr}</pre>
                                            </div>
                                        )}
                                        <div className="mt-2 small text-muted">
                                            Exit Code: {runOutput.exitCode != null ? runOutput.exitCode : '—'} {runOutput.timedOut && '(timeout)'}
                                        </div>
                                    </div>
                                )}

                                <div className="mt-3 d-flex justify-content-between flex-wrap gap-2 battle-footer-actions">
                                    <div className="battle-action-btn-group">
                                        {!isFinished && (
                                            <>
                                                <button
                                                    type="button"
                                                    className="btn btn_1 battle-action-btn"
                                                    onClick={handleSubmit}
                                                    aria-label="Submit your solution"
                                                >
                                                    Submit Solution
                                                </button>
                                                <button
                                                    type="button"
                                                    className="btn btn-success battle-action-btn"
                                                    onClick={handleRunCode}
                                                    disabled={runLoading}
                                                    aria-busy={runLoading}
                                                    aria-label={runLoading ? 'Running...' : 'Run code'}
                                                >
                                                    {runLoading ? 'Running...' : 'Run'}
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
                                                {isHost && (
                                                    <button
                                                        type="button"
                                                        className="btn btn-danger battle-action-btn"
                                                        onClick={handleEnd}
                                                        aria-label="End the competition as host"
                                                    >
                                                        End Competition
                                                    </button>
                                                )}
                                            </>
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
                        </div>
                    </section>
                </div>

                {!isFinished && competition.status === 'IN_PROGRESS' && (
                    <div className="row mt-3 mb-4">
                        <div className="col-12">
                            <div className="battle-chat-panel" role="region" aria-label="Battle chat">
                                <div className="battle-chat-panel-inner">
                                    <div className="battle-chat-head">
                                        <span className="battle-chat-title">Battle chat</span>
                                        <span className="battle-chat-sub">
                                            <strong>Team:</strong> type normally (2v2: teammates only).{' '}
                                            <strong>All:</strong> start with <kbd className="battle-chat-kbd">/all</kbd> for the other team.
                                            In 1v1 both see the same messages.
                                        </span>
                                    </div>
                                    <div className="battle-chat-msgs" role="log" aria-live="polite" aria-relevant="additions" ref={battleChatMsgsRef} onScroll={handleChatScroll}>
                                        {battleChatMessages.length === 0 && (
                                            <p className="battle-chat-empty">No messages yet.</p>
                                        )}
                                        {battleChatMessages.map((m, i) => {
                                            const mine = String(m.fromUserId) === myUserId;
                                            const ch = m.channel === 'all' ? 'all' : 'team';
                                            const ally =
                                                myTeam &&
                                                myTeam.some((uid) => String(uid) === String(m.fromUserId));
                                            let roleTag = mine ? 'You' : ally ? 'Teammate' : 'Opponent';
                                            if (!myTeam) roleTag = mine ? 'You' : 'Opponent';
                                            return (
                                                <div
                                                    key={`${m.ts}-${i}`}
                                                    className={`battle-chat-line${mine ? ' battle-chat-line--mine' : ''}`}
                                                >
                                                    <span className={`battle-chat-badge battle-chat-badge--${ch}`}>
                                                        {ch === 'all' ? 'All' : 'Team'}
                                                    </span>
                                                    <span className="battle-chat-role">{roleTag}</span>
                                                    <span className="battle-chat-meta">
                                                        <span className="battle-chat-who">{m.senderName || 'Player'}</span>
                                                        <span className="battle-chat-text">{m.text}</span>
                                                    </span>
                                                </div>
                                            );
                                        })}
                                        <div ref={battleChatEndRef} />
                                    </div>
                                    {unreadChat > 0 && (
                                        <button
                                            type="button"
                                            className="battle-chat-unread"
                                            onClick={() => {
                                                const el = battleChatMsgsRef.current;
                                                if (el) el.scrollTop = el.scrollHeight;
                                                setUnreadChat(0);
                                            }}
                                        >
                                            ↓ {unreadChat} new message{unreadChat > 1 ? 's' : ''}
                                        </button>
                                    )}
                                    <div className="battle-chat-compose">
                                        <input
                                            type="text"
                                            className="battle-chat-input"
                                            value={battleChatInput}
                                            onChange={(e) => setBattleChatInput(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter' && !e.shiftKey) {
                                                    e.preventDefault();
                                                    sendBattleChat();
                                                }
                                            }}
                                            placeholder="Message…  (/all for both teams)"
                                            maxLength={500}
                                            aria-label="Battle chat message"
                                        />
                                        <button type="button" className="battle-chat-send" onClick={sendBattleChat}>
                                            Send
                                        </button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </main>
            <Footer />
        </div>
    );
}
