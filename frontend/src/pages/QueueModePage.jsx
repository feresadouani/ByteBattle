import { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import './QueueModePage.css';
import { io } from 'socket.io-client';
import { API_BASE_URL, DEFAULT_AVATAR_URL } from '../config/api';

const API = API_BASE_URL;
const QUEUE_STATE_KEY = 'league_queue_state_v1';
const QUEUE_CLIENT_ID_KEY = 'league_queue_client_id_v1';
const QUEUE_RESTORE_MAX_AGE_MS = 45_000;

// Floating code particles config
const PARTICLES = [
    { symbol: '</>', left: '7%', duration: '20s', delay: '0s', size: 13 },
    { symbol: '{}', left: '18%', duration: '26s', delay: '4s', size: 11 },
    { symbol: '=>', left: '32%', duration: '18s', delay: '8s', size: 15 },
    { symbol: '01', left: '48%', duration: '30s', delay: '1s', size: 10 },
    { symbol: '();', left: '61%', duration: '22s', delay: '6s', size: 12 },
    { symbol: '[]', left: '74%', duration: '24s', delay: '10s', size: 11 },
    { symbol: '&&', left: '87%', duration: '19s', delay: '3s', size: 13 },
    { symbol: '::', left: '43%', duration: '23s', delay: '13s', size: 12 },
    { symbol: '??', left: '93%', duration: '17s', delay: '5s', size: 10 },
];

// Ring circumference for SVG countdown
const RING_R = 30;
const RING_CIRC = 2 * Math.PI * RING_R; // ≈188.5

export default function QueueModePage() {
    const { user } = useAuth();
    const navigate = useNavigate();

    const getDisplayNameFromUser = (u) => {
        if (!u) return null;
        const fullName = `${u.firstname || ''} ${u.lastname || ''}`.trim();
        return fullName || u.email || u.name || null;
    };

    const resolveAvatarUrl = (maybeUrl) => {
        if (!maybeUrl) return DEFAULT_AVATAR_URL;
        if (typeof maybeUrl !== 'string') return DEFAULT_AVATAR_URL;
        if (/^https?:\/\//i.test(maybeUrl)) return maybeUrl;
        if (maybeUrl.startsWith('/')) return `${API_BASE_URL}${maybeUrl}`;
        return `${API_BASE_URL}/${maybeUrl}`;
    };

    const [challenges, setChallenges] = useState([]);
    const [languages, setLanguages] = useState([]);
    const [difficultyFilter, setDifficultyFilter] = useState('ALL');
    const [languageFilter, setLanguageFilter] = useState('ALL');
    const [modeFilter, setModeFilter] = useState('1v1'); // '1v1' or '2v2'

    const [queueChatMessages, setQueueChatMessages] = useState([]);
    const [queueChatInput, setQueueChatInput] = useState('');
    const queueChatListRef = useRef(null);

    const [inQueue, setInQueue] = useState(false);
    const [searching, setSearching] = useState(false);
    const [matched, setMatched] = useState(false);
    const [opponent, setOpponent] = useState(null);

    const [elapsed, setElapsed] = useState(0); // seconds in queue

    // 1v1 match animation state
    const [matchAnim, setMatchAnim] = useState(null); // { myName, myAvatarUrl, oppName, oppAvatarUrl, gameId }

    const [queueSessionId, setQueueSessionId] = useState(null);
    const [clientId] = useState(() => {
        try {
            const existing = localStorage.getItem(QUEUE_CLIENT_ID_KEY);
            if (existing) return existing;
            const created = `c_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
            localStorage.setItem(QUEUE_CLIENT_ID_KEY, created);
            return created;
        } catch {
            return `c_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
        }
    });
    const bcRef = useRef(null);
    const socketRef = useRef(null);
    const stateRef = useRef({ inQueue: false, languageFilter: 'ALL', difficultyFilter: 'ALL', queueSessionId: null, user: null });
    const offerOpponentRef = useRef(null); // { name, avatarUrl }

    const [offerModal, setOfferModal] = useState(null);
    const [winPrediction, setWinPrediction] = useState(null);
    const [queueCount, setQueueCount] = useState({ count: 0, required: 2 }); // live player count in queue
    const acceptancesRef = useRef({});
    const validOfferIdsRef = useRef(new Set());
    const offerTimerRef = useRef(null); // tracks the active countdown interval

    const persistQueueState = (next) => {
        try {
            if (!next?.inQueue) {
                localStorage.removeItem(QUEUE_STATE_KEY);
                return;
            }
            localStorage.setItem(
                QUEUE_STATE_KEY,
                JSON.stringify({
                    ...next,
                    updatedAt: Date.now(),
                }),
            );
        } catch (e) { }
    };

    const clearQueueState = () => {
        try { localStorage.removeItem(QUEUE_STATE_KEY); } catch (e) { }
    };

    const emitJoinQueue = (sessionId, lang, diff, mode = '1v1') => {
        const payload = {
            language: lang,
            difficulty: diff,
            mode: mode,
            clientId,
            queueSessionId: sessionId,
            user: {
                id: user?.id || user?._id,
                firstname: user?.firstname,
                lastname: user?.lastname,
                email: user?.email,
                profilePicture: user?.profilePicture || null,
            },
        };

        const socket = socketRef.current;
        if (!socket) return;

        const runEmit = () => {
            try { socket.emit('join_queue', payload); } catch (e) { }
        };

        if (socket.connected) {
            runEmit();
            return;
        }

        try {
            socket.once('connect', runEmit);
            socket.connect();
        } catch (e) { }
    };

    useEffect(() => {
        if (!user) return;
        try {
            // Only auto-resume queue on an actual browser refresh, not on normal navigation.
            const navEntry = performance.getEntriesByType?.('navigation')?.[0];
            const navType = navEntry?.type || 'navigate';
            const isReload = navType === 'reload';
            if (!isReload) return;

            const raw = localStorage.getItem(QUEUE_STATE_KEY);
            if (!raw) return;
            const saved = JSON.parse(raw);
            if (!saved || !saved.inQueue) return;

            const updatedAt = Number(saved.updatedAt || 0);
            if (!updatedAt || Date.now() - updatedAt > QUEUE_RESTORE_MAX_AGE_MS) {
                clearQueueState();
                return;
            }

            const me = String(user?.id || user?._id || '');
            if (!me || String(saved.userId || '') !== me) {
                return;
            }

            const restoredLanguage = saved.languageFilter || 'ALL';
            const restoredDifficulty = saved.difficultyFilter || 'ALL';
            const restoredMode = saved.modeFilter || '1v1';
            const restoredSession = saved.queueSessionId || `session_${Date.now()}_${Math.floor(Math.random() * 100000)}`;

            setLanguageFilter(restoredLanguage);
            setDifficultyFilter(restoredDifficulty);
            setModeFilter(restoredMode);
            setQueueSessionId(restoredSession);
            setInQueue(true);
            setSearching(true);
            setMatched(false);
            setElapsed(0);
            stateRef.current = {
                inQueue: true,
                languageFilter: restoredLanguage,
                difficultyFilter: restoredDifficulty,
                modeFilter: restoredMode,
                queueSessionId: restoredSession,
                user,
            };

            persistQueueState({
                inQueue: true,
                userId: me,
                languageFilter: restoredLanguage,
                difficultyFilter: restoredDifficulty,
                modeFilter: restoredMode,
                queueSessionId: restoredSession,
            });
        } catch (e) { }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.id, user?._id]);

    // ── Elapsed timer while in queue ──────────────────────────────
    useEffect(() => {
        if (!inQueue) { setElapsed(0); return; }
        const t = setInterval(() => setElapsed(s => s + 1), 1000);
        return () => clearInterval(t);
    }, [inQueue]);

    const fmtElapsed = (s) => {
        const m = Math.floor(s / 60);
        const sec = s % 60;
        return `${m}:${sec.toString().padStart(2, '0')}`;
    };

    // Keep latest local state for socket callbacks without recreating socket.
    useEffect(() => {
        stateRef.current = { inQueue, languageFilter, difficultyFilter, modeFilter, queueSessionId, user };
    }, [inQueue, languageFilter, difficultyFilter, modeFilter, queueSessionId, user]);

    useEffect(() => {
        if (!inQueue) return;
        try {
            const chatEl = queueChatListRef.current;
            if (!chatEl) return;

            const distanceFromBottom = chatEl.scrollHeight - chatEl.scrollTop - chatEl.clientHeight;
            const shouldAutoScroll = distanceFromBottom < 120;

            if (shouldAutoScroll) {
                chatEl.scrollTop = chatEl.scrollHeight;
            }
        } catch {
            /* ignore */
        }
    }, [queueChatMessages, inQueue]);

    const sendQueueChat = useCallback(() => {
        const text = queueChatInput.trim();
        if (!text || !socketRef.current?.connected) return;
        const st = stateRef.current;
        const senderName = st.user
            ? (`${st.user.firstname || ''} ${st.user.lastname || ''}`.trim() || st.user.email)
            : 'You';
        socketRef.current.emit('queue_speak', {
            clientId,
            text,
            senderName,
            language: st.languageFilter || 'ALL',
            difficulty: st.difficultyFilter || 'ALL',
            mode: st.modeFilter || '1v1',
        });
        setQueueChatInput('');
    }, [clientId, queueChatInput]);

    // ── Socket setup ──────────────────────────────────────────────
    useEffect(() => {
        try {
            const rawUserId = user?.id ?? user?._id;
            const socket = io(`${API_BASE_URL}/match`, {
                query: {
                    clientId,
                    ...(rawUserId != null && rawUserId !== ''
                        ? { userId: String(rawUserId) }
                        : {}),
                    name: user?.firstname || user?.email || '',
                },
            });
            socketRef.current = socket;

            socket.on('connect', () => {
                const st = stateRef.current;
                if (st?.inQueue && st?.queueSessionId) {
                    emitJoinQueue(st.queueSessionId, st.languageFilter || 'ALL', st.difficultyFilter || 'ALL', st.modeFilter || '1v1');
                }
            });

            socket.on('offer', (payload) => {
                if (!stateRef.current.inQueue) return;
                validOfferIdsRef.current.add(payload.offerId);
                
                if (payload?.mode === '2v2') {
                    // 2v2 offer
                    showOfferModal({
                        offerId: payload.offerId,
                        mode: '2v2',
                        teammates: payload.teammates || [],
                        opponents: payload.opponents || [],
                        offerExpiresAt: payload.offerExpiresAt,
                    });
                } else {
                    // 1v1 offer
                    if (payload?.opponent?.clientId === clientId) return;
                    const oppUser = payload?.opponent?.user || null;
                    const oppName = getDisplayNameFromUser(oppUser) || 'Opponent';
                    const oppAvatarUrl = resolveAvatarUrl(
                        oppUser?.profilePicture || oppUser?.avatarUrl || oppUser?.avatar || oppUser?.picture || oppUser?.image
                    );
                    offerOpponentRef.current = { name: oppName, avatarUrl: oppAvatarUrl };
                    stateRef.current.offerOpponentName = oppName;
                    stateRef.current.offerOpponentAvatarUrl = oppAvatarUrl;

                    // Fetch win prediction from ML service
                    const myId = user?._id || user?.id;
                    const oppId = oppUser?.id || oppUser?._id;
                    setWinPrediction(null);
                    if (myId && oppId) {
                        axios.get(`${API}/ml/predict-winner`, {
                            params: { p1: String(myId), p2: String(oppId) },
                            withCredentials: true,
                        })
                            .then(({ data }) => setWinPrediction(data))
                            .catch(() => { /* silently skip if ML service is down */ });
                    }

                    showOfferModal({
                        offerId: payload.offerId,
                        mode: '1v1',
                        opponent: { ...payload.opponent, name: oppName, avatarUrl: oppAvatarUrl },
                        offerExpiresAt: payload.offerExpiresAt,
                    });
                }
            });

            socket.on('offer_cancelled', (p) => {
                clearOfferTimer();
                if (p?.reason === 'declined') {
                    // If this client already left queue (manual decline), keep it that way.
                    if (!stateRef.current.inQueue) {
                        setOfferModal(null);
                        return;
                    }
                    // Opponent side remains queued and continues searching.
                    setOfferModal(o => o ? { ...o, declined: true } : o);
                    setTimeout(() => continueQueueSearch(), 1200);
                } else {
                    // Timed out server-side — stay queued and keep searching.
                    continueQueueSearch();
                }
            });

            socket.on('match_preparing', (p) => {
                setOfferModal((o) => {
                    if (!o) return o;
                    if (p?.offerId && o.offerId !== p.offerId) return o;
                    return { ...o, opponentAccepted: true, preparing: true };
                });
            });

            // opponent_declined arrives alongside offer_cancelled — kept as a redundant safety net
            socket.on('opponent_declined', () => {
                clearOfferTimer();
                setOfferModal(o => o ? { ...o, declined: true } : o);
                setTimeout(() => continueQueueSearch(), 1200);
            });

            socket.on('queue_update', (p) => {
                setQueueCount({ count: p.count ?? 0, required: p.required ?? 2 });
            });

            socket.on('queue_chat_message', (msg) => {
                if (!msg?.text) return;
                setQueueChatMessages((prev) => [...prev.slice(-199), msg]);
            });

            socket.on('queue_requeued', () => {
                setInQueue(true);
                setSearching(true);
                setMatched(false);
                setOpponent(null);
            });

            socket.on('game_created', (p) => {
                const competitionId = p?.competitionId || p?.game?.competitionId || null;
                const gameId = p?.game?._id || p?.game?.id || null;
                const playerNames = Array.isArray(p?.game?.playerNames) ? p.game.playerNames : [];
                const myNameFromUser = getDisplayNameFromUser(user) || myDisplayName;
                const oppNameFromGame = playerNames.length >= 2
                    ? (playerNames.find((n) => n && n !== myNameFromUser) || null)
                    : null;
                const oppName = oppNameFromGame
                    || offerOpponentRef.current?.name
                    || stateRef.current.offerOpponentName
                    || offerModal?.opponent?.name
                    || opponent?.name
                    || null;
                const oppAvatarUrl = offerOpponentRef.current?.avatarUrl
                    || stateRef.current.offerOpponentAvatarUrl
                    || offerModal?.opponent?.avatarUrl
                    || DEFAULT_AVATAR_URL;
                setOfferModal(null);
                leaveQueue();
                // Show animation then navigate
                triggerMatchAnimation(competitionId, { name: oppName, avatarUrl: oppAvatarUrl });
            });
        } catch (e) {
            console.warn('Socket init failed', e);
        }

        return () => {
            // Disconnect old socket when effect re-runs or component unmounts
            try { socket.disconnect(); } catch (e) { }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [clientId, user?.id, user?._id, user?.email]);

    // ── BroadcastChannel setup ────────────────────────────────────
    useEffect(() => {
        if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;

        if (bcRef.current) bcRef.current.close();
        bcRef.current = new BroadcastChannel('league_queue_channel');
        bcRef.current.postMessage({ type: 'ping', clientId, ts: Date.now() });

        bcRef.current.onmessage = (ev) => {
            const msg = ev.data;
            if (!msg) return;
            if (msg.clientId && msg.clientId === clientId) {
                if (msg.type === 'ping') return;
                return;
            }
            if (msg.type === 'ping') return;

            const state = stateRef.current;

            if (msg.type === 'join') {
                if (state.inQueue) {
                    const langMatch = msg.settings.language === state.languageFilter || state.languageFilter === 'ALL' || msg.settings.language === 'ALL';
                    const diffMatch = msg.settings.difficulty === state.difficultyFilter || state.difficultyFilter === 'ALL' || msg.settings.difficulty === 'ALL';
                    if (langMatch && diffMatch) {
                        const offerId = `offer_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
                        bcRef.current.postMessage({
                            type: 'offer', offerId,
                            from: clientId, to: msg.clientId,
                            opponent: {
                                name: state.user?.firstname || state.user?.email || 'Opponent',
                                profilePicture: state.user?.profilePicture || null,
                                language: state.languageFilter,
                                difficulty: state.difficultyFilter,
                            },
                        });
                    }
                }
            }

            if (msg.type === 'offer' && msg.to === clientId) {
                // Double-check language/difficulty compatibility before showing popup
                const myLang = state.languageFilter;
                const myDiff = state.difficultyFilter;
                const offerLang = msg.opponent?.language;
                const offerDiff = msg.opponent?.difficulty;
                const langOk = myLang === 'ALL' || offerLang === 'ALL' || myLang === offerLang;
                const diffOk = myDiff === 'ALL' || offerDiff === 'ALL' || myDiff === offerDiff;
                if (!langOk || !diffOk) return; // Incompatible — ignore this offer
                // Cache opponent name for animation (survives leaveQueue)
                stateRef.current.offerOpponentName = msg.opponent?.name || null;
                stateRef.current.offerOpponentAvatarUrl = resolveAvatarUrl(msg.opponent?.profilePicture);
                offerOpponentRef.current = {
                    name: stateRef.current.offerOpponentName,
                    avatarUrl: stateRef.current.offerOpponentAvatarUrl,
                };
                showOfferModal({ offerId: msg.offerId, opponent: msg.opponent });
                acceptancesRef.current[msg.offerId] = acceptancesRef.current[msg.offerId] || { accepted: new Set(), offer: msg };
            }

            if (msg.type === 'accept') {
                const { offerId, from } = msg;
                acceptancesRef.current[offerId] = acceptancesRef.current[offerId] || { accepted: new Set(), offer: null };
                acceptancesRef.current[offerId].accepted.add(from);
                const acc = acceptancesRef.current[offerId].accepted;
                if (from !== clientId) {
                    setOfferModal(o => (o && o.offerId === offerId) ? { ...o, opponentAccepted: true } : o);
                }
                if (acc.has(clientId) && acc.size >= 2) {
                    setOfferModal(o => (o && o.offerId === offerId) ? { ...o, opponentAccepted: true, preparing: true } : o);
                    setTimeout(() => {
                        const games = JSON.parse(localStorage.getItem('mock_games') || '[]');
                        const newGame = {
                            id: `g_${Date.now()}`, players: Array.from(acc),
                            offerId, startedAt: Date.now(),
                            settings: acceptancesRef.current[offerId].offer?.opponent || {},
                        };
                        games.push(newGame);
                        localStorage.setItem('mock_games', JSON.stringify(games));
                        bcRef.current.postMessage({ type: 'game_created', game: newGame });
                        const oppNameBC = acceptancesRef.current[offerId].offer?.opponent?.name || null;
                        const oppAvatarUrlBC = resolveAvatarUrl(acceptancesRef.current[offerId].offer?.opponent?.profilePicture);
                        setOfferModal(null);
                        leaveQueue();
                        triggerMatchAnimation(newGame.id, { name: oppNameBC, avatarUrl: oppAvatarUrlBC });
                    }, 1400);
                }
            }

            if (msg.type === 'game_created') {
                const oppNameMsg = msg.game?.opponent?.name
                    || stateRef.current?.offerOpponentName
                    || null;
                setOfferModal(null);
                leaveQueue();
                triggerMatchAnimation(msg.game?.id || null, {
                    name: oppNameMsg,
                    avatarUrl: stateRef.current?.offerOpponentAvatarUrl || DEFAULT_AVATAR_URL,
                });
            }

            if (msg.type === 'decline') {
                if (msg.from === clientId) return;
                // Show declined state briefly, then continue searching in queue.
                clearOfferTimer();
                setOfferModal(o => (o && o.offerId === msg.offerId) ? { ...o, declined: true } : o);
                setTimeout(() => continueQueueSearch(), 1200);
            }
        };

        return () => {
            if (bcRef.current) bcRef.current.close();
            try { socketRef.current?.disconnect(); } catch (e) { }
        };
    }, [clientId]);

    // ── Fetch active languages (managed in Backoffice) ───────────
    useEffect(() => {
        const fetchLanguages = async () => {
            try {
                const { data } = await axios.get(`${API}/languages/active`, { withCredentials: true });
                setLanguages(Array.isArray(data) ? data : []);
            } catch {
                // If user isn't authenticated yet, API will 401; keep list empty.
                setLanguages([]);
            }
        };
        fetchLanguages();
    }, []);

    // ── Fetch challenges ──────────────────────────────────────────
    useEffect(() => {
        const fetch = async () => {
            try {
                const { data } = await axios.get(`${API}/challenges`, { withCredentials: true });
                setChallenges(Array.isArray(data) ? data : []);
            } catch { setChallenges([]); }
        };
        fetch();
    }, []);

    const languageOptions = useMemo(() => {
        const opts = [{ value: 'ALL', label: 'All Languages' }];
        (Array.isArray(languages) ? languages : []).forEach((lang) => {
            if (!lang?.name) return;
            const labelBase = lang.displayName || lang.name;
            const label = lang.version ? `${labelBase} (${lang.version})` : labelBase;
            opts.push({ value: lang.name, label });
        });
        return opts;
    }, [languages]);

    // ── Queue actions ─────────────────────────────────────────────
    function joinQueue() {
        if (!user) return navigate('/login');
        const newSessionId = `session_${Date.now()}_${Math.floor(Math.random() * 100000)}`;
        setQueueSessionId(newSessionId);
        setInQueue(true);
        setSearching(true);
        setMatched(false);
        setElapsed(0);
        stateRef.current = { inQueue: true, languageFilter, difficultyFilter, modeFilter, queueSessionId: newSessionId, user };
        persistQueueState({
            inQueue: true,
            userId: String(user?.id || user?._id || ''),
            languageFilter,
            difficultyFilter,
            modeFilter,
            queueSessionId: newSessionId,
        });

        setQueueCount({ count: 1, required: modeFilter === '2v2' ? 4 : 2 });

        try { bcRef.current?.postMessage({ type: 'join', clientId, settings: { language: languageFilter, difficulty: difficultyFilter, mode: modeFilter }, user: { name: user?.firstname || user?.email } }); }
        catch (e) { }
        emitJoinQueue(newSessionId, languageFilter, difficultyFilter, modeFilter);
    }

    function clearOfferTimer() {
        if (offerTimerRef.current) {
            clearInterval(offerTimerRef.current);
            offerTimerRef.current = null;
        }
    }

    function continueQueueSearch() {
        setMatched(false);
        setOpponent(null);
        setSearching(true);
        setOfferModal(null);
    }

    function leaveQueue() {
        clearOfferTimer();
        setInQueue(false);
        setSearching(false);
        setMatched(false);
        setOpponent(null);
        setOfferModal(null);
        setQueueSessionId(null);
        validOfferIdsRef.current.clear();
        acceptancesRef.current = {};
        stateRef.current = { inQueue: false, languageFilter: 'ALL', difficultyFilter: 'ALL', modeFilter: '1v1', queueSessionId: null, user: stateRef.current.user };
        setQueueCount({ count: 0, required: 2 });
        setQueueChatMessages([]);
        setQueueChatInput('');
        clearQueueState();
        try { bcRef.current?.postMessage({ type: 'leave', clientId }); } catch (e) { }
        try {
            socketRef.current?.emit('leave_queue', {
                clientId,
                queueSessionId,
                language: languageFilter,
                difficulty: difficultyFilter,
                mode: modeFilter,
            });
        } catch (e) { }
    }

    // ── 1v1 animation then navigate ───────────────────────────────
    function triggerMatchAnimation(gameId, resolvedOpponent) {
        const myName = user ? (`${user.firstname || ''} ${user.lastname || ''}`.trim() || user.email) : 'You';
        const myAvatarUrl = resolveAvatarUrl(user?.profilePicture);

        // Use explicitly passed opponent first, then fall back to cached offer info, then live state (for local match flow)
        const oppName = resolvedOpponent?.name
            || offerOpponentRef.current?.name
            || stateRef.current?.offerOpponentName
            || opponent?.name
            || offerModal?.opponent?.name
            || 'Opponent';
        const oppAvatarUrl = resolveAvatarUrl(
            resolvedOpponent?.avatarUrl
            || offerOpponentRef.current?.avatarUrl
            || stateRef.current?.offerOpponentAvatarUrl
            || offerModal?.opponent?.avatarUrl
            || offerModal?.opponent?.profilePicture
        );

        setMatchAnim({ myName, myAvatarUrl, oppName, oppAvatarUrl, gameId });
        setTimeout(() => {
            setMatchAnim(null);
            if (gameId) {
                navigate(`/battle/${gameId}`);
            }
        }, 4500);
    }

    // ── Offer modal ───────────────────────────────────────────────
    const OFFER_COUNTDOWN = 10;
    const OFFER_COUNTDOWN_MS = OFFER_COUNTDOWN * 1000;

    function showOfferModal(offer) {
        setWinPrediction(null);
        // Always clear any previous running timer before showing a new offer
        clearOfferTimer();

        const expiresAt = Number(offer?.offerExpiresAt) || (Date.now() + OFFER_COUNTDOWN_MS);
        const initialRemaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));

        setOfferModal({
            ...offer,
            offerExpiresAt: expiresAt,
            countdown: initialRemaining,
            accepted: !!offer?.accepted,
            opponentAccepted: !!offer?.opponentAccepted,
            declined: false,
        });

        if (initialRemaining <= 0) {
            if (stateRef.current.inQueue) {
                try { socketRef.current?.emit('decline_offer', { offerId: offer.offerId }); } catch (e) { }
                setOfferModal(o => (o && o.offerId === offer.offerId) ? { ...o, declined: true, timedOut: true } : o);
                setTimeout(() => continueQueueSearch(), 1200);
            }
            return;
        }

        offerTimerRef.current = setInterval(() => {
            const remaining = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
            setOfferModal(o => {
                // If the modal was already dismissed (null) or belongs to a different offer, stop
                if (!o || o.offerId !== offer.offerId) {
                    clearOfferTimer();
                    return o;
                }
                return { ...o, countdown: remaining };
            });
            if (remaining <= 0) {
                clearOfferTimer();
                // Auto-decline offer but keep the player queued.
                if (stateRef.current.inQueue) {
                    bcRef.current?.postMessage({ type: 'decline', offerId: offer.offerId, from: clientId });
                    try { socketRef.current?.emit('decline_offer', { offerId: offer.offerId }); } catch (e) { }
                    // Show timed-out state briefly, then continue queue search.
                    setOfferModal(o => (o && o.offerId === offer.offerId) ? { ...o, declined: true, timedOut: true } : o);
                    setTimeout(() => continueQueueSearch(), 1200);
                }
            }
        }, 1000);
    }

    function acceptOffer(offerId) {
        // Accept works for both socket-sourced offers (in validOfferIdsRef) and BC-sourced offers
        clearOfferTimer();
        acceptancesRef.current[offerId] = acceptancesRef.current[offerId] || { accepted: new Set(), offer: null };
        acceptancesRef.current[offerId].accepted.add(clientId);
        bcRef.current?.postMessage({ type: 'accept', offerId, from: clientId });
        if (socketRef.current?.connected) {
            socketRef.current.emit('accept_offer', { offerId, clientId }, (resp) => {
                console.log('Server accept_offer response:', resp);
            });
        }
        setOfferModal(o => o ? { ...o, accepted: true } : o);
    }

    function declineOffer(offerId) {
        // Works for both socket and BC offers — no guard on validOfferIdsRef
        clearOfferTimer();
        bcRef.current?.postMessage({ type: 'decline', offerId, from: clientId });
        if (socketRef.current?.connected) socketRef.current.emit('decline_offer', { offerId });
        leaveQueue();
    }

    // ── Helpers ───────────────────────────────────────────────────
    const myDisplayName = user
        ? (`${user.firstname || ''} ${user.lastname || ''}`.trim() || user.email)
        : 'You';
    const myInitial = user ? (user.firstname ? user.firstname[0] : user.email[0]).toUpperCase() : 'U';

    // Countdown ring stroke offset
    const ringOffset = offerModal
        ? RING_CIRC - (RING_CIRC * (offerModal.countdown / 10))
        : RING_CIRC;

    // ── Render ────────────────────────────────────────────────────
    return (
        <div className="queue-page">
            {/* Ambient orbs */}
            <div className="queue-orb queue-orb--red" aria-hidden="true" />
            <div className="queue-orb queue-orb--blue" aria-hidden="true" />
            <div className="queue-orb queue-orb--purple" aria-hidden="true" />

            {/* Floating code particles */}
            <div className="queue-particles" aria-hidden="true">
                {PARTICLES.map((p, i) => (
                    <span
                        key={i}
                        className="queue-particle"
                        style={{
                            left: p.left,
                            animationDuration: p.duration,
                            animationDelay: p.delay,
                            fontSize: `${p.size}px`,
                            bottom: '-20px',
                        }}
                    >
                        {p.symbol}
                    </span>
                ))}
            </div>

            <div className="queue-content">
                <Header />

                {/* Breadcrumb */}
                <section className="breadcrumb_part loc-page-hero">
                    <div className="container">
                        <div className="row justify-content-center">
                            <div className="col-lg-8">
                                <div className="breadcrumb_iner">
                                    <h2>Queue</h2>
                                    <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                                        <p>
                                            <Link to="/">Home</Link>{' '}
                                            <span aria-hidden="true">//</span> Mode{' '}
                                            <span aria-hidden="true">//</span> Queue
                                        </p>
                                    </nav>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Main section */}
                <section className="queue-section">
                    <div className="container">

                        {/* Hero title */}
                        <div className="row justify-content-center mb-4">
                            <div className="col-lg-8 text-center">
                                <h2 className="queue-hero-title">Find Your Opponent</h2>
                                <p className="queue-hero-sub">Select your preferences and enter the queue to battle another coder in real-time.</p>
                            </div>
                        </div>

                        {/* Filter panel */}
                        <div className="row justify-content-center mb-5">
                            <div className="col-lg-9 col-md-11">
                                <div className="queue-filter-panel">

                                    <div className="queue-filter-panel-header">
                                        <span className="queue-filter-panel-title">⚙ Match Settings</span>
                                    </div>

                                    {/* Game Mode Selection */}
                                    <div className="row g-3 mb-3">
                                        <div className="col-12">
                                            <label className="queue-filter-label">
                                                <span className="queue-filter-label-icon">🎮</span> Game Mode
                                            </label>
                                            <div className="queue-mode-buttons">
                                                <button
                                                    className={`queue-mode-btn ${modeFilter === '1v1' ? 'active' : ''}`}
                                                    onClick={() => setModeFilter('1v1')}
                                                    disabled={inQueue}
                                                >
                                                    1v1 Duel
                                                </button>
                                                <button
                                                    className={`queue-mode-btn ${modeFilter === '2v2' ? 'active' : ''}`}
                                                    onClick={() => setModeFilter('2v2')}
                                                    disabled={inQueue}
                                                >
                                                    2v2 Team Battle
                                                </button>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="row align-items-end g-3">

                                        {/* Difficulty */}
                                        <div className="col-md-4">
                                            <label className="queue-filter-label">
                                                <span className="queue-filter-label-icon">🎯</span> Difficulty
                                            </label>
                                            <div className="queue-select-wrap">
                                                <select
                                                    className="queue-filter-select"
                                                    value={difficultyFilter}
                                                    onChange={e => setDifficultyFilter(e.target.value)}
                                                    disabled={inQueue}
                                                >
                                                    <option value="ALL">All Difficulties</option>
                                                    <option value="EASY">Easy</option>
                                                    <option value="MEDIUM">Medium</option>
                                                    <option value="HARD">Hard</option>
                                                </select>
                                            </div>
                                        </div>

                                        {/* Language */}
                                        <div className="col-md-4">
                                            <label className="queue-filter-label">
                                                <span className="queue-filter-label-icon">💻</span> Language
                                            </label>
                                            <div className="queue-select-wrap">
                                                <select
                                                    className="queue-filter-select"
                                                    value={languageFilter}
                                                    onChange={e => setLanguageFilter(e.target.value)}
                                                    disabled={inQueue}
                                                >
                                                    {languageOptions.map((opt) => (
                                                        <option key={opt.value} value={opt.value}>
                                                            {opt.label}
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                        </div>

                                        {/* Action button */}
                                        <div className="col-md-4 d-flex align-items-end" style={{ paddingBottom: '1px' }}>
                                            {!inQueue ? (
                                                <button className="queue-join-btn w-100" onClick={joinQueue}>
                                                    ⚔️ &nbsp;Join Queue
                                                </button>
                                            ) : (
                                                <button className="queue-leave-btn w-100" onClick={leaveQueue}>
                                                    Leave Queue
                                                </button>
                                            )}
                                        </div>

                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Queue stage area */}
                        <div className="row justify-content-center">
                            <div className="col-lg-10 col-md-12">

                                {/* Idle hint */}
                                {!inQueue && (
                                    <div className="queue-idle-hint">
                                        <span className="hint-icon">⚔️</span>
                                        <p>Select your settings above and hit <strong style={{ color: '#e2eaf4' }}>Join Queue</strong> to find an opponent.</p>
                                    </div>
                                )}

                                {/* In-queue stage */}
                                {inQueue && (
                                    <div className={`queue-stage ${modeFilter === '2v2' ? 'queue-stage--2v2' : ''}`}>

                                        {modeFilter === '2v2' ? (
                                            /* ── 2v2 Layout ── */
                                            <>
                                                {/* Team Alpha */}
                                                <div className="q-team-block q-team-block--alpha">
                                                    <div className="q-team-label-row">👥 Your Team</div>
                                                    <div className="q-team-slots">
                                                        {/* Slot 1 — You (always filled) */}
                                                        <div className="q-slot q-slot--filled q-slot--me">
                                                            <div className="q-slot-avatar q-slot-avatar--me">{myInitial}</div>
                                                            <div className="q-slot-name">{myDisplayName}</div>
                                                            <div className="q-slot-badge q-slot-badge--you">✓ You</div>
                                                        </div>
                                                        {/* Slot 2 — Waiting */}
                                                        <div className="q-slot q-slot--waiting">
                                                            <div className="q-slot-avatar q-slot-avatar--waiting">?</div>
                                                            <div className="q-slot-name">Waiting...</div>
                                                            <div className="q-slot-badge q-slot-badge--waiting">⏳ Open</div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Centre */}
                                                <div className="q-vs-centre q-vs-centre--2v2">
                                                    <div className={`q-vs-badge ${searching ? 'pulse' : ''}`}>VS</div>
                                                    <div className="q-progress-ring">
                                                        <svg viewBox="0 0 64 64" width="64" height="64">
                                                            <circle className="q-prog-bg" cx="32" cy="32" r="28" />
                                                            <circle
                                                                className="q-prog-fill"
                                                                cx="32" cy="32" r="28"
                                                                strokeDasharray={`${2 * Math.PI * 28}`}
                                                                strokeDashoffset={`${2 * Math.PI * 28 * (1 - queueCount.count / queueCount.required)}`}
                                                            />
                                                        </svg>
                                                        <div className="q-prog-label">
                                                            <span className="q-prog-num">{queueCount.count}</span>
                                                            <span className="q-prog-sep">/</span>
                                                            <span className="q-prog-req">{queueCount.required}</span>
                                                        </div>
                                                    </div>
                                                    <div className="q-searching">
                                                        <span>Searching</span>
                                                        <div className="q-dots">
                                                            <span className="q-dot" />
                                                            <span className="q-dot" />
                                                            <span className="q-dot" />
                                                        </div>
                                                        <div className="q-timer">{fmtElapsed(elapsed)}</div>
                                                    </div>
                                                    <div className="q-hint-2v2">Need {queueCount.required} players with<br />same language &amp; difficulty</div>
                                                </div>

                                                {/* Team Beta */}
                                                <div className="q-team-block q-team-block--beta">
                                                    <div className="q-team-label-row">⚔️ Opponent Team</div>
                                                    <div className="q-team-slots">
                                                        <div className="q-slot q-slot--waiting">
                                                            <div className="q-slot-avatar q-slot-avatar--waiting">?</div>
                                                            <div className="q-slot-name">Waiting...</div>
                                                            <div className="q-slot-badge q-slot-badge--waiting">⏳ Open</div>
                                                        </div>
                                                        <div className="q-slot q-slot--waiting">
                                                            <div className="q-slot-avatar q-slot-avatar--waiting">?</div>
                                                            <div className="q-slot-name">Waiting...</div>
                                                            <div className="q-slot-badge q-slot-badge--waiting">⏳ Open</div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </>
                                        ) : (
                                            /* ── 1v1 Layout (original) ── */
                                            <>
                                                {/* Me card */}
                                                <div className="q-card q-card--me">
                                                    <span className="q-rank-badge q-rank-badge--me">🔴 You</span>
                                                    <span className="q-level-badge">Lv. 1</span>
                                                    <div className="q-avatar q-avatar--me">{myInitial}</div>
                                                    <div className="q-name">{myDisplayName}</div>
                                                    <div className="q-meta">
                                                        {languageFilter === 'ALL' ? 'Any language' : languageFilter}
                                                        &nbsp;•&nbsp;
                                                        {difficultyFilter === 'ALL' ? 'Any difficulty' : difficultyFilter}
                                                    </div>
                                                </div>

                                                {/* VS centre */}
                                                <div className="q-vs-centre">
                                                    <div className={`q-vs-badge ${searching ? 'pulse' : ''}`}>VS</div>
                                                    {searching && !matched && (
                                                        <div className="q-searching">
                                                            <span>Searching</span>
                                                            <div className="q-dots">
                                                                <span className="q-dot" />
                                                                <span className="q-dot" />
                                                                <span className="q-dot" />
                                                            </div>
                                                            <div className="q-timer">{fmtElapsed(elapsed)}</div>
                                                        </div>
                                                    )}
                                                    {matched && opponent && (
                                                        <div className="q-searching" style={{ color: '#00e676' }}>
                                                            <span>✓ Match Found!</span>
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Opponent card */}
                                                <div className={`q-card q-card--opponent ${matched ? 'q-card--matched' : ''}`}>
                                                    <span className="q-rank-badge q-rank-badge--opp">
                                                        {matched ? '🔵 Rival' : '⏳ ???'}
                                                    </span>
                                                    {matched && <span className="q-level-badge">Lv. ?</span>}
                                                    <div className={`q-avatar q-avatar--opponent ${matched ? 'found' : ''}`}>
                                                        {matched ? (opponent.name[0] || 'R').toUpperCase() : '?'}
                                                        {matched && <div className="q-avatar-ready">✓</div>}
                                                    </div>
                                                    <div className="q-name">{matched ? opponent.name : 'Searching...'}</div>
                                                    <div className="q-meta">
                                                        {matched
                                                            ? `${opponent.language} • ${opponent.difficulty}`
                                                            : 'Looking for a match'}
                                                    </div>
                                                    {matched && (
                                                        <button
                                                            className="queue-join-btn mt-3"
                                                            style={{ fontSize: '0.85rem', padding: '9px 20px', height: 'auto', width: '100%' }}
                                                            onClick={() => triggerMatchAnimation(null)}
                                                        >
                                                            Start Battle ⚔️
                                                        </button>
                                                    )}
                                                </div>
                                            </>
                                        )}
                                    </div>
                                )}

                                {inQueue && (
                                    <div className="queue-chat-panel" role="region" aria-label="Queue chat">
                                        <div className="queue-chat-panel-inner">
                                            <div className="queue-chat-head">
                                                <span className="queue-chat-title">Queue chat</span>
                                                <span className="queue-chat-sub">
                                                    Type normally for <strong>team</strong> only (2v2). Start with <kbd>/all</kbd> for <strong>both teams</strong>.
                                                    While searching, everyone in your pool sees messages.
                                                </span>
                                            </div>
                                            <div
                                                ref={queueChatListRef}
                                                className="queue-chat-msgs"
                                                role="log"
                                                aria-live="polite"
                                                aria-relevant="additions"
                                            >
                                                {queueChatMessages.length === 0 && (
                                                    <p className="queue-chat-empty">No messages yet — say hi to your queue.</p>
                                                )}
                                                {queueChatMessages.map((m, i) => {
                                                    const mine = String(m.clientId) === String(clientId);
                                                    const ch = m.channel === 'all' ? 'all' : 'team';
                                                    return (
                                                        <div
                                                            key={`${m.ts}-${i}`}
                                                            className={`queue-chat-line${mine ? ' queue-chat-line--mine' : ''}`}
                                                        >
                                                            <span className={`queue-chat-badge queue-chat-badge--${ch}`}>
                                                                {ch === 'all' ? 'All' : 'Team'}
                                                            </span>
                                                            <span className="queue-chat-meta">
                                                                <span className="queue-chat-who">{m.senderName || 'Player'}</span>
                                                                <span className="queue-chat-text">{m.text}</span>
                                                            </span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                            <div className="queue-chat-compose">
                                                <input
                                                    type="text"
                                                    className="queue-chat-input"
                                                    value={queueChatInput}
                                                    onChange={(e) => setQueueChatInput(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter' && !e.shiftKey) {
                                                            e.preventDefault();
                                                            sendQueueChat();
                                                        }
                                                    }}
                                                    placeholder="Message…  (/all for everyone)"
                                                    maxLength={500}
                                                    aria-label="Queue chat message"
                                                />
                                                <button type="button" className="queue-chat-send" onClick={sendQueueChat}>
                                                    Send
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>
                        </div>

                    </div>
                </section>

                <Footer />
            </div>

            {/* ── Offer Modal ── */}
            {offerModal && (
                <div className="q-modal-overlay">
                    <div className="q-modal-card">
                        <div className="q-modal-badge">⚡ Match Request</div>

                        {offerModal.mode === '2v2' ? (
                            <>
                                <h3 className="q-modal-title">2v2 Battle Ready!</h3>
                                <p className="q-modal-opp">Your team vs the opposing team</p>
                                
                                {/* 2v2 Team Display */}
                                <div className="q-modal-teams-wrap">
                                    <div className="q-modal-team q-modal-team--yours">
                                        <div className="q-team-label">Your Team</div>
                                        <div className="q-team-members">
                                            {(offerModal.teammates || []).map((teammate, idx) => (
                                                <div key={idx} className="q-team-member">
                                                    {teammate.name || `Player ${idx + 1}`}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="q-modal-teams-spacer">VS</div>
                                    <div className="q-modal-team q-modal-team--opponents">
                                        <div className="q-team-label">Opponent Team</div>
                                        <div className="q-team-members">
                                            {(offerModal.opponents || []).map((opponent, idx) => (
                                                <div key={idx} className="q-team-member">
                                                    {opponent.name || `Player ${idx + 1}`}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </>
                        ) : (
                            <>
                                <h3 className="q-modal-title">Opponent Found!</h3>
                                <p className="q-modal-opp">
                                    <strong>{offerModal.opponent?.name || 'Unknown'}</strong>
                                    {' '}wants to battle&nbsp;—&nbsp;
                                    {offerModal.opponent?.language || '?'} &bull; {offerModal.opponent?.difficulty || '?'}
                                </p>

                                {/* ── Win Prediction Bar ── */}
                                {winPrediction ? (
                                    (winPrediction.player1IsNew || winPrediction.player2IsNew) ? (
                                        <div className="q-win-prediction q-win-prediction--new">
                                            <span className="q-win-vs-label" style={{ display: 'block', marginBottom: 10 }}>Win Prediction</span>
                                            <div className="q-win-new-row">
                                                <div className={`q-win-new-player ${winPrediction.player1IsNew ? 'q-win-new-player--new' : ''}`}>
                                                    <span className="q-win-new-name">{myDisplayName}</span>
                                                    {winPrediction.player1IsNew ? (
                                                        <>
                                                            <span className="q-win-new-badge">🆕 New Player</span>
                                                            <span className="q-win-new-hint">
                                                                {winPrediction.matchesRequired - winPrediction.player1MatchesPlayed} match{winPrediction.matchesRequired - winPrediction.player1MatchesPlayed !== 1 ? 'es' : ''} to unlock
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span className="q-win-pct q-win-pct--me">
                                                            {winPrediction.player1WinProbability}%
                                                        </span>
                                                    )}
                                                </div>
                                                <span className="q-win-new-vs">VS</span>
                                                <div className={`q-win-new-player ${winPrediction.player2IsNew ? 'q-win-new-player--new' : ''}`}>
                                                    <span className="q-win-new-name">{offerModal.opponent?.name || 'Opponent'}</span>
                                                    {winPrediction.player2IsNew ? (
                                                        <>
                                                            <span className="q-win-new-badge">🆕 New Player</span>
                                                            <span className="q-win-new-hint">
                                                                {winPrediction.matchesRequired - winPrediction.player2MatchesPlayed} match{winPrediction.matchesRequired - winPrediction.player2MatchesPlayed !== 1 ? 'es' : ''} to unlock
                                                            </span>
                                                        </>
                                                    ) : (
                                                        <span className="q-win-pct q-win-pct--opp">
                                                            {winPrediction.player2WinProbability}%
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="q-win-prediction">
                                            <div className="q-win-names">
                                                <span>{myDisplayName}</span>
                                                <span className="q-win-vs-label">Win Prediction</span>
                                                <span>{offerModal.opponent?.name || 'Opponent'}</span>
                                            </div>
                                            <div className="q-win-bar-track">
                                                <div
                                                    className="q-win-bar-fill q-win-bar-fill--me"
                                                    style={{ width: `${winPrediction.player1WinProbability}%` }}
                                                />
                                                <div
                                                    className="q-win-bar-fill q-win-bar-fill--opp"
                                                    style={{ width: `${winPrediction.player2WinProbability}%` }}
                                                />
                                            </div>
                                            <div className="q-win-pcts">
                                                <span className="q-win-pct q-win-pct--me">
                                                    {winPrediction.player1WinProbability}%
                                                </span>
                                                <span className="q-win-pct q-win-pct--opp">
                                                    {winPrediction.player2WinProbability}%
                                                </span>
                                            </div>
                                        </div>
                                    )
                                ) : (
                                    <div className="q-win-prediction q-win-prediction--loading">
                                        Analyzing players…
                                    </div>
                                )}
                            </>
                        )}

                        {!offerModal.declined ? (
                            <>
                                {!offerModal.accepted ? (
                                    <>
                                        {/* SVG countdown ring */}
                                        <div className="q-countdown-wrap">
                                            <div className="q-countdown-ring">
                                                <svg viewBox="0 0 70 70" width="76" height="76">
                                                    <circle className="ring-bg" cx="35" cy="35" r={RING_R} />
                                                    <circle
                                                        className="ring-fill"
                                                        cx="35" cy="35" r={RING_R}
                                                        strokeDasharray={RING_CIRC}
                                                        strokeDashoffset={RING_CIRC - (RING_CIRC * (offerModal.countdown / OFFER_COUNTDOWN))}
                                                    />
                                                </svg>
                                                <div className="ring-num">{offerModal.countdown}</div>
                                            </div>
                                            <div className="q-countdown-label">seconds to accept</div>
                                        </div>

                                        <div className="q-modal-actions">
                                            <button
                                                className="q-btn-accept"
                                                onClick={() => acceptOffer(offerModal.offerId)}
                                            >
                                                ✓ Accept
                                            </button>
                                            <button
                                                className="q-btn-decline"
                                                onClick={() => declineOffer(offerModal.offerId)}
                                            >
                                                Decline
                                            </button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <div
                                            className={`q-modal-status ${offerModal.preparing ? 'q-modal-status--preparing' : (offerModal.opponentAccepted || offerModal.allAccepted ? 'q-modal-status--both' : 'q-modal-status--waiting')}`}
                                        >
                                            {offerModal.preparing ? (
                                                <span className="q-preparing-inline">
                                                    🛠 Preparing game
                                                    <span className="q-inline-dots" aria-hidden="true">
                                                        <span className="q-inline-dot" />
                                                        <span className="q-inline-dot" />
                                                        <span className="q-inline-dot" />
                                                    </span>
                                                </span>
                                            ) : offerModal.opponentAccepted || offerModal.allAccepted
                                                ? '🎮 Both players ready — starting now!'
                                                : '⏳ Accepted — waiting for opponent...'}
                                        </div>
                                        <div className="q-modal-actions">
                                            <button className="q-btn-accept" disabled>
                                                {offerModal.preparing ? 'Preparing...' : 'Accepted'}
                                            </button>
                                        </div>
                                    </>
                                )}
                            </>
                        ) : (
                            <>
                                <div className="q-modal-status q-modal-status--declined">
                                    {offerModal.timedOut
                                        ? '⏱ Time ran out. Staying in queue and searching for a new match…'
                                        : '✕ Opponent declined — searching for a new match…'}
                                </div>
                                {/* Only show close button if the player is being removed from queue (timed out / they declined) */}
                                {(offerModal.timedOut || !inQueue) && (
                                    <div className="q-modal-actions">
                                        <button className="q-btn-close" onClick={() => setOfferModal(null)}>
                                            Close
                                        </button>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* ── 1v1 Match Animation Overlay ── */}
            {matchAnim && (
                <div className="match-anim-overlay">

                    {/* Dual-tone radial split */}
                    <div className="match-anim-bg match-anim-bg--red" />
                    <div className="match-anim-bg match-anim-bg--blue" />

                    {/* Scan-line texture */}
                    <div className="match-anim-scanlines" aria-hidden="true" />

                    {/* Center energy beam */}
                    <div className="match-anim-beam" aria-hidden="true" />

                    {/* Floating sparks */}
                    {[...Array(12)].map((_, i) => (
                        <div
                            key={i}
                            className="match-spark"
                            style={{
                                width: `${4 + (i % 4) * 3}px`,
                                height: `${4 + (i % 4) * 3}px`,
                                top: `${20 + (i * 37) % 65}%`,
                                left: `${8 + (i * 53) % 84}%`,
                                '--tx': `${(i % 2 === 0 ? 1 : -1) * (40 + i * 8)}px`,
                                '--ty': `${-60 - i * 10}px`,
                                animationDuration: `${0.8 + (i % 5) * 0.25}s`,
                                animationDelay: `${0.4 + (i % 6) * 0.15}s`,
                                background: i % 2 === 0 ? 'rgba(255,82,82,0.9)' : 'rgba(64,196,255,0.9)',
                            }}
                        />
                    ))}

                    {/* MATCH FOUND header */}
                    <div className="match-anim-header">
                        <span className="match-anim-header-badge">⚔ Match Found</span>
                    </div>

                    {/* Players + VS row */}
                    <div className="match-anim-players">

                        {/* Me */}
                        <div className="match-anim-player">
                            <div className="match-anim-player-tag match-anim-player-tag--me">YOU</div>
                            <div className="match-anim-avatar match-anim-avatar--me">
                                <span className="match-anim-initial">{myInitial}</span>
                                <img
                                    className="match-anim-avatar-img"
                                    src={matchAnim.myAvatarUrl || DEFAULT_AVATAR_URL}
                                    alt="Your avatar"
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                                <div className="match-anim-avatar-ring match-anim-avatar-ring--me" />
                            </div>
                            <div className="match-anim-player-name">{matchAnim.myName}</div>
                        </div>

                        {/* Centre VS */}
                        <div className="match-anim-vs-wrap">
                            <div className="match-anim-vs-badge">VS</div>
                            <div className="match-anim-label">BATTLE STARTS</div>
                        </div>

                        {/* Opponent */}
                        <div className="match-anim-player">
                            <div className="match-anim-player-tag match-anim-player-tag--opp">RIVAL</div>
                            <div className="match-anim-avatar match-anim-avatar--opp">
                                <span className="match-anim-initial">{(matchAnim.oppName?.[0] || 'O').toUpperCase()}</span>
                                <img
                                    className="match-anim-avatar-img"
                                    src={matchAnim.oppAvatarUrl || DEFAULT_AVATAR_URL}
                                    alt="Opponent avatar"
                                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                                />
                                <div className="match-anim-avatar-ring match-anim-avatar-ring--opp" />
                            </div>
                            <div className="match-anim-player-name">{matchAnim.oppName}</div>
                        </div>
                    </div>

                    {/* Loading bar at bottom */}
                    <div className="match-anim-bottom">
                        <div className="match-anim-loading-bar-wrap">
                            <div className="match-anim-loading-bar" />
                            <div className="match-anim-loading-bar-shimmer" />
                        </div>
                        <div className="match-anim-bottom-text">Preparing the arena…</div>
                    </div>
                </div>
            )}

        </div>
    );
}
