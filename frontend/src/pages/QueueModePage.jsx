import { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import './QueueModePage.css';
import { io } from 'socket.io-client';
import { API_BASE_URL } from '../config/api';

const API = API_BASE_URL;

export default function QueueModePage() {
    const { user } = useAuth();
    const navigate = useNavigate();

    const [challenges, setChallenges] = useState([]);
    const [loading, setLoading] = useState(true);

    const [difficultyFilter, setDifficultyFilter] = useState('ALL');
    const [languageFilter, setLanguageFilter] = useState('ALL');

    const [inQueue, setInQueue] = useState(false);
    const [searching, setSearching] = useState(false);
    const [matched, setMatched] = useState(false);
    const [opponent, setOpponent] = useState(null);
    const [queueSessionId, setQueueSessionId] = useState(null); // Track current queue session to ignore stale offers
    
    // Initialize clientId immediately (not lazy) so it's stable
    const [clientId] = useState(() => `c_${Date.now()}_${Math.floor(Math.random()*100000)}`);
    const bcRef = useRef(null);
    const socketRef = useRef(null);
    const stateRef = useRef({ inQueue: false, languageFilter: 'ALL', difficultyFilter: 'ALL', user: null });
    const [offerModal, setOfferModal] = useState(null); // { offerId, opponent, countdown }
    const acceptancesRef = useRef({});
    const validOfferIdsRef = useRef(new Set()); // Track which offerIds are valid for current queue session

    // Update state ref whenever these change so the broadcast listener reads the latest values
    useEffect(() => {
        // Setup socket.io connection as a server fallback for cross-device/tab matching
        try {
            const socket = io(`${API_BASE_URL}/match`, { query: { clientId, userId: user?.id, name: user?.firstname || user?.email } });
            socketRef.current = socket;
            socket.on('connect', () => {
                console.log('✓ Socket connected to /match namespace, socket.id:', socket.id, 'isConnected:', socket.connected);
            });
            socket.on('disconnect', () => {
                console.log('✗ Socket disconnected from /match namespace');
            });
            socket.on('offer', (payload) => {
                console.log('Socket OFFER received', payload, 'current inQueue:', stateRef.current.inQueue, 'my clientId:', clientId);
                // Only show offer if we're currently in queue (not from stale old session)
                if (!stateRef.current.inQueue) {
                    console.log('Ignoring offer because not currently in queue');
                    return;
                }
                // Don't match with yourself
                if (payload?.opponent?.clientId === clientId) {
                    console.log('Ignoring offer - opponent is same as me');
                    return;
                }
                // Mark this offerId as valid for current session
                validOfferIdsRef.current.add(payload.offerId);
                showOfferModal({ offerId: payload.offerId, opponent: payload.opponent });
            });
            socket.on('offer_cancelled', (p) => {
                console.log('Socket OFFER cancelled', p);
                if (p?.reason === 'declined') {
                    // mark modal as declined so the same popup shows that opponent declined
                    setOfferModal(o => o ? { ...o, declined: true } : o);
                } else {
                    setOfferModal(null);
                }
            });
            socket.on('opponent_declined', (p) => {
                console.log('Socket OPPONENT_DECLINED', p);
                // show declined state in the same modal
                setOfferModal(o => o ? { ...o, declined: true } : o);
                // also leave queue on declined
                leaveQueue();
            });
            socket.on('game_created', (p) => {
                console.log('Socket GAME created', p);
                const gameId = p?.game?._id || p?.game?.id || (p?.game && typeof p.game === 'string' ? p.game : null);
                try { alert('Game created: ' + (gameId || '(unknown id)') + ' (server)'); } catch (e) {}
                // clear modal and leave queue
                setOfferModal(null);
                leaveQueue();
            });
        } catch (e) {
            console.warn('Socket init failed', e);
        }
        stateRef.current = { inQueue, languageFilter, difficultyFilter, user };
    }, [inQueue, languageFilter, difficultyFilter, user, queueSessionId, socketRef]);

    useEffect(() => {
        const fetchChallenges = async () => {
            try {
                const { data } = await axios.get(`${API}/challenges`, { withCredentials: true });
                setChallenges(Array.isArray(data) ? data : []);
            } catch (err) {
                setChallenges([]);
            } finally {
                setLoading(false);
            }
        };
        fetchChallenges();
    }, []);

    useEffect(() => {
        // Setup BroadcastChannel for cross-tab queue simulation
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
            console.log('=== Setting up BroadcastChannel with clientId:', clientId);
            
            // Close old channel if exists (StrictMode creates effect twice)
            if (bcRef.current) {
                bcRef.current.close();
                console.log('=== Closed old channel');
            }
            
            bcRef.current = new BroadcastChannel('league_queue_channel');
            console.log('=== Channel created, ready to receive messages', { bcRef: !!bcRef.current });

            // announce presence to help debug cross-tab visibility
            try {
                bcRef.current.postMessage({ type: 'ping', clientId, ts: Date.now() });
                console.log('=== Sent initial ping from', clientId);
            } catch (e) {
                console.warn('=== Failed to send initial ping', e);
            }
            
            bcRef.current.onmessage = (ev) => {
                const msg = ev.data;
                console.log('✓✓✓ RECEIVED MESSAGE (raw):', ev, 'parsed:', msg);
                
                // Ignore empty messages
                if (!msg) {
                    console.log('=== Ignoring empty message');
                    return;
                }
                
                // Ignore own messages when explicitly echoed
                if (msg.clientId && msg.clientId === clientId) {
                    console.log('=== Ignoring own message (clientId match)', msg.clientId, 'vs', clientId);
                    // continue processing pings or diagnostics even if own
                    if (msg.type === 'ping') return; // skip pings from self
                    return;
                }

                // log ping messages for diagnostics
                if (msg.type === 'ping') {
                    console.log('=== Received PING from', msg.clientId, 'ts:', msg.ts);
                    return;
                }
                
                const state = stateRef.current;
                console.log('=== Current state - inQueue:', state.inQueue, 'lang:', state.languageFilter, 'diff:', state.difficultyFilter);

                if (msg.type === 'join') {
                    console.log('=== Processing JOIN from', msg.clientId, 'inQueue state:', state.inQueue);
                    // if I'm in queue and settings match the joiner, send an offer to them
                    if (state.inQueue) {
                        console.log('=== I am in queue, checking language match...');
                        const langMatch = msg.settings.language === state.languageFilter || state.languageFilter === 'ALL' || msg.settings.language === 'ALL';
                        const diffMatch = msg.settings.difficulty === state.difficultyFilter || state.difficultyFilter === 'ALL' || msg.settings.difficulty === 'ALL';
                        console.log('=== Lang match:', langMatch, 'Msg lang:', msg.settings.language, 'My lang:', state.languageFilter);
                        console.log('=== Diff match:', diffMatch, 'Msg diff:', msg.settings.difficulty, 'My diff:', state.difficultyFilter);
                        
                        if (langMatch && diffMatch) {
                            // send offer
                            const offerId = `offer_${Date.now()}_${Math.floor(Math.random()*100000)}`;
                            console.log('=== ✓✓✓ SENDING OFFER:', offerId, 'to', msg.clientId);
                            try {
                                bcRef.current.postMessage({ 
                                    type: 'offer', 
                                    offerId, 
                                    from: clientId, 
                                    to: msg.clientId, 
                                    opponent: { 
                                        name: state.user?.firstname || state.user?.email || 'Opponent', 
                                        language: state.languageFilter, 
                                        difficulty: state.difficultyFilter 
                                    } 
                                });
                                console.log('=== Offer posted', offerId, 'from', clientId, 'to', msg.clientId);
                            } catch (e) {
                                console.error('=== Failed posting offer', e, 'offerId', offerId);
                            }
                        } else {
                            console.log('=== NO MATCH - not sending offer');
                        }
                    } else {
                        console.log('=== I am NOT in queue, cannot send offer');
                    }
                }

                if (msg.type === 'offer') {
                    console.log('=== Processing OFFER, directed to me?', msg.to, 'vs my id:', clientId);
                    if (msg.to === clientId) {
                        console.log('=== ✓✓✓ SHOWING OFFER MODAL for', msg.opponent.name);
                        showOfferModal({ offerId: msg.offerId, opponent: msg.opponent });
                        acceptancesRef.current[msg.offerId] = acceptancesRef.current[msg.offerId] || { accepted: new Set(), offer: msg };
                    }
                }

                if (msg.type === 'accept') {
                    console.log('=== Processing ACCEPT for offer', msg.offerId);
                    const { offerId, from } = msg;
                    acceptancesRef.current[offerId] = acceptancesRef.current[offerId] || { accepted: new Set(), offer: null };
                    acceptancesRef.current[offerId].accepted.add(from);
                    const acc = acceptancesRef.current[offerId].accepted;
                    console.log('=== Acceptances for', offerId, ':', Array.from(acc));
                    // if the accept came from the other player, mark opponentAccepted on the modal so UI updates
                    if (from !== clientId) {
                        setOfferModal(o => (o && o.offerId === offerId) ? { ...o, opponentAccepted: true } : o);
                    }
                    if (acc.has(clientId) && acc.size >= 2) {
                        const games = JSON.parse(localStorage.getItem('mock_games') || '[]');
                        const newGame = { id: `g_${Date.now()}`, players: Array.from(acc), offerId, startedAt: Date.now(), settings: acceptancesRef.current[offerId].offer?.opponent || {} };
                        games.push(newGame);
                        localStorage.setItem('mock_games', JSON.stringify(games));
                        console.log('=== ✓✓✓ GAME CREATED:', newGame.id);
                        bcRef.current.postMessage({ type: 'game_created', game: newGame });
                    }
                }

                if (msg.type === 'game_created') {
                    console.log('=== ✓✓✓ Game created notification:', msg.game.id);
                    try { alert('Game created: ' + msg.game.id + '. (Mock)'); } catch (e) {}
                    leaveQueue();
                }

                if (msg.type === 'decline') {
                    if (offerModal && msg.offerId === offerModal.offerId) {
                        setOfferModal(null);
                    }
                }
            };
            
            return () => {
                console.log('=== Cleaning up BroadcastChannel');
                if (bcRef.current) {
                    bcRef.current.close();
                }
                try {
                    socketRef.current?.disconnect();
                } catch (e) {}
            };
        }
    }, [clientId]);

    const DEFAULT_LANGUAGES = [
        'JavaScript',
        'Python',
        'Java',
        'C++',
        'C#',
        'Go',
        'Rust',
        'TypeScript',
        'Ruby',
        'PHP',
    ];

    const availableLanguages = useMemo(() => {
        const fetched = new Set(challenges.map(c => c.language).filter(Boolean));
        const languages = [...DEFAULT_LANGUAGES];
        fetched.forEach((l) => {
            if (!languages.includes(l)) languages.push(l);
        });
        return ['ALL', ...languages];
    }, [challenges]);

    function joinQueue() {
        if (!user) return navigate('/login');
        
        // Create a new queue session ID to ignore stale offers
        const newSessionId = `session_${Date.now()}_${Math.floor(Math.random()*100000)}`;
        setQueueSessionId(newSessionId);
        
        // Update state immediately (before async operations)
        setInQueue(true);
        setSearching(true);
        setMatched(false);
        
        // Also update stateRef immediately so BroadcastChannel listener sees inQueue=true
        stateRef.current = { inQueue: true, languageFilter: languageFilter, difficultyFilter: difficultyFilter, user: user };

        // Simulate searching and matching: only match if there exists a challenge with same filters
        const possible = challenges.find(c => {
            const diffMatch = difficultyFilter === 'ALL' || (c.difficulty && c.difficulty.toUpperCase() === difficultyFilter);
            const langMatch = languageFilter === 'ALL' || (c.language && c.language === languageFilter);
            return diffMatch && langMatch;
        });

        // Keep searching for a short while, then either match or keep searching
        const delay = Math.floor(2000 + Math.random() * 4000);
        setTimeout(() => {
            if (possible) {
                setOpponent({ name: 'RivalCoder', language: possible.language || 'Any', difficulty: possible.difficulty || 'MEDIUM' });
                setMatched(true);
                setSearching(false);
            } else {
                // still searching visually, but after some time show a "no opponent yet" state
                setSearching(true);
            }
        }, delay);

        // Broadcast join to other tabs for cross-tab matching
        console.log('Broadcasting join from clientId:', clientId, 'with settings:', { language: languageFilter, difficulty: difficultyFilter });
        try {
            bcRef.current?.postMessage({ type: 'join', clientId: clientId, settings: { language: languageFilter, difficulty: difficultyFilter }, user: { name: user?.firstname || user?.email } });
        } catch (err) {
            console.error('Error posting join message:', err);
        }

        // Also notify server fallback
        try {
            socketRef.current?.emit('join_queue', { language: languageFilter, difficulty: difficultyFilter, clientId, queueSessionId: newSessionId, user: { id: user?.id, firstname: user?.firstname, lastname: user?.lastname, email: user?.email, name: user?.firstname || user?.lastname || user?.email } });
        } catch (e) { console.warn('socket emit join_queue failed', e); }
    }

    function leaveQueue() {
        setInQueue(false);
        setSearching(false);
        setMatched(false);
        setOpponent(null);
        setOfferModal(null); // Clear any open offer modal
        setQueueSessionId(null); // Clear queue session so stale offers are ignored
        validOfferIdsRef.current.clear(); // Clear all valid offerIds from previous session
        acceptancesRef.current = {}; // Clear old acceptances from previous queue session

        try {
            bcRef.current?.postMessage({ type: 'leave', clientId: clientId });
        } catch (err) {}

        try {
            socketRef.current?.emit('leave_queue', { language: languageFilter, difficulty: difficultyFilter, clientId });
        } catch (e) {}
    }

    // Accept modal handling
    function showOfferModal(offer) {
        setOfferModal({ ...offer, countdown: 10, accepted: false, declined: false });
        // start countdown
        let remaining = 10;
        const tick = setInterval(() => {
            remaining -= 1;
            setOfferModal(o => o ? { ...o, countdown: remaining } : o);
            if (remaining <= 0) {
                clearInterval(tick);
                // auto-decline
                bcRef.current?.postMessage({ type: 'decline', offerId: offer.offerId, from: clientId });
                try { socketRef.current?.emit('decline_offer', { offerId: offer.offerId }); } catch (e) {}
                // mark as declined
                setOfferModal(o => o ? { ...o, declined: true } : o);
                leaveQueue();
            }
        }, 1000);
    }

    function acceptOffer(offerId) {
        // Check if this offer is valid for current session
        if (!validOfferIdsRef.current.has(offerId)) {
            console.log('Ignoring accept - offerId not valid for current session');
            return;
        }
        console.log('Accept clicked for', offerId, 'clientId:', clientId);
        // record our own acceptance locally because BroadcastChannel messages from self are ignored
        acceptancesRef.current[offerId] = acceptancesRef.current[offerId] || { accepted: new Set(), offer: null };
        acceptancesRef.current[offerId].accepted.add(clientId);

        bcRef.current?.postMessage({ type: 'accept', offerId, from: clientId });
        // Ensure server receives accept so it can persist the game
        if (socketRef.current && socketRef.current.connected) {
            console.log('✓ Socket connected. Emitting accept_offer to server for', offerId, 'with clientId:', clientId);
            socketRef.current.emit('accept_offer', { offerId, clientId }, (resp) => {
                console.log('✓ Server accept_offer response:', resp);
            });
        } else {
            console.warn('✗ Socket not connected (connected:', socketRef.current?.connected, '), accept_offer not sent to server');
        }
        // show accepted state in the modal and wait for opponent
        setOfferModal(o => o ? { ...o, accepted: true } : o);
    }

    function declineOffer(offerId) {
        // Check if this offer is valid for current session
        if (!validOfferIdsRef.current.has(offerId)) {
            console.log('Ignoring decline - offerId not valid for current session');
            return;
        }
        bcRef.current?.postMessage({ type: 'decline', offerId, from: clientId });
        if (socketRef.current && socketRef.current.connected) {
            console.log('Emitting decline_offer to server for', offerId);
            socketRef.current.emit('decline_offer', { offerId });
        }
        setOfferModal(null);
        leaveQueue();
    }

    return (
        <div className="body_bg solo-section">
            <Header />
            <section className="breadcrumb_part">
                <div className="container">
                    <div className="row justify-content-center">
                        <div className="col-lg-6">
                            <div className="breadcrumb_iner">
                                <h2>Queue</h2>
                                <div className="breadcrumb_iner_item">
                                    <p>Home <span>//</span> Mode <span>//</span> Queue</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="section_padding">
                <div className="container">
                    <div className="row justify-content-center mb-5">
                        <div className="col-lg-8">
                            <div className="section_tittle text-center">
                                <h2 className="text-white">QUEUE - FIND AN OPPONENT</h2>
                                <p className="text-muted">Pick language and difficulty, then join the queue.</p>
                            </div>
                        </div>
                    </div>

                    <div className="row justify-content-center mb-4">
                        <div className="col-lg-8">
                            <div className="filter-section">
                                <div className="row align-items-end">
                                    <div className="col-md-5 mb-3 mb-md-0">
                                        <label className="filter-label">Difficulty</label>
                                        {!inQueue ? (
                                            <select className="form-control filter-control" value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)}>
                                                <option value="ALL">All Difficulties</option>
                                                <option value="EASY">Easy</option>
                                                <option value="MEDIUM">Medium</option>
                                                <option value="HARD">Hard</option>
                                            </select>
                                        ) : (
                                            <div className="form-control filter-control" style={{ backgroundColor: '#e9ecef', cursor: 'not-allowed', color: '#666' }}>{difficultyFilter}</div>
                                        )}
                                    </div>
                                    <div className="col-md-5">
                                        <label className="filter-label">Language</label>
                                        {!inQueue ? (
                                            <select className="form-control filter-control" value={languageFilter} onChange={(e) => setLanguageFilter(e.target.value)}>
                                                {availableLanguages.map(lang => (
                                                    <option key={lang} value={lang}>{lang === 'ALL' ? 'All Languages' : lang}</option>
                                                ))}
                                            </select>
                                        ) : (
                                            <div className="form-control filter-control" style={{ backgroundColor: '#e9ecef', cursor: 'not-allowed', color: '#666' }}>{languageFilter}</div>
                                        )}
                                    </div>
                                    <div className="col-md-2 text-right">
                                        {!inQueue ? (
                                            <button className="btn_1 join-btn" onClick={joinQueue}>Join Queue</button>
                                        ) : (
                                            <button className="btn_2 leave-btn" onClick={leaveQueue}>Leave</button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="row justify-content-center">
                        <div className="col-lg-10">
                            {!inQueue && (
                                <div className="queue-hint text-center py-5 text-muted">
                                    Pick your settings above, then hit <strong>Join Queue</strong> to find an opponent.
                                </div>
                            )}

                            {inQueue && (
                                <div className="queue-stage">
                                    <div className="player-card">
                                        <div className="avatar-circle">{(user && (user.firstname || user.lastname)) ? (user.firstname ? user.firstname[0] : user.email[0]) : 'U'}</div>
                                        <div className="player-name">{user ? `${user.firstname || ''} ${user.lastname || ''}`.trim() || user.email : 'You'}</div>
                                        <div className="player-meta">{languageFilter} • {difficultyFilter}</div>
                                    </div>

                                    <div className="vs-card">
                                        <div className={`vs-badge ${searching ? 'pulse' : ''}`}>VS</div>

                                        {!matched && (
                                            <div className="searching-text">
                                                <span>Searching for opponents</span>
                                                <span className="dots"><i className="dot"/> <i className="dot"/> <i className="dot"/></span>
                                            </div>
                                        )}

                                        {matched && opponent && (
                                            <div className="matched-controls">
                                                <div className="matched-label">Match found with <strong>{opponent.name}</strong></div>
                                                <button className="btn_1 start-btn" onClick={() => navigate('/battle/queued')}>Start Battle</button>
                                            </div>
                                        )}
                                    </div>

                                    <div className="opponent-card">
                                        <div className="op-avatar-circle">{matched ? (opponent.name[0] || 'R') : '...'}</div>
                                        <div className="opponent-name">{matched ? opponent.name : 'Searching...'}</div>
                                        <div className="opponent-meta">{matched ? `${opponent.language} • ${opponent.difficulty}` : 'Looking for match'}</div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </section>

            <Footer />

            {/* Offer modal (simple) */}
            {offerModal && (
                <div className="queue-offer-modal">
                            <div className="queue-offer-card">
                                <h4>Opponent Found</h4>
                                <p className="mb-2">{offerModal.opponent.name} — {offerModal.opponent.language} • {offerModal.opponent.difficulty}</p>
                                {!offerModal.declined ? (
                                    <>
                                        {!offerModal.accepted ? (
                                            <p>Accept within <strong>{offerModal.countdown}s</strong></p>
                                        ) : (
                                            <p className="text-success">Accepted — waiting for opponent{offerModal.opponentAccepted ? ' (opponent accepted)' : ''}</p>
                                        )}
                                        <div className="d-flex justify-content-center mt-3">
                                            <button className="btn_1 start-btn mr-2" onClick={() => acceptOffer(offerModal.offerId)} disabled={!!offerModal.accepted}>{offerModal.accepted ? 'Accepted' : 'Accept'}</button>
                                            <button className="btn_2 leave-btn" onClick={() => declineOffer(offerModal.offerId)} disabled={!!offerModal.accepted}>Decline</button>
                                        </div>
                                    </>
                                ) : (
                                    <>
                                        <p className="text-muted">Opponent declined the match.</p>
                                        <div className="d-flex justify-content-center mt-3">
                                            <button className="btn_2 leave-btn" onClick={() => setOfferModal(null)}>Close</button>
                                        </div>
                                    </>
                                )}
                            </div>
                </div>
            )}
        </div>
    );
}
