import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import CompetitionForm from '../components/CompetitionForm';
import CompetitionLobby from '../components/CompetitionLobby';
import { API_BASE_URL } from '../config/api';
import './CompetitionPage.css';

const API = API_BASE_URL;

export default function CompetitionPage() {
    const { user } = useAuth();
    const [searchParams, setSearchParams] = useSearchParams();
    const [showForm, setShowForm] = useState(false);
    const [joinCode, setJoinCode] = useState(['', '', '', '']);
    const [message, setMessage] = useState('');
    const [currentLobby, setCurrentLobby] = useState(null);

    // Pre-fill join code from URL ?code=1234
    useEffect(() => {
        const code = searchParams.get('code');
        if (code && /^\d{4}$/.test(code)) {
            setJoinCode(code.split(''));
        }
    }, [searchParams]);

    const handleJoinCodeChange = (index, value) => {
        if (value.length > 1) return; // Only allow single digit
        if (!/^\d*$/.test(value)) return; // Only allow digits

        const newCode = [...joinCode];
        newCode[index] = value;
        setJoinCode(newCode);

        // Auto-focus next input
        if (value && index < 3) {
            document.getElementById(`code-${index + 1}`)?.focus();
        }
    };

    const handleKeyDown = (index, e) => {
        if (e.key === 'Backspace' && !joinCode[index] && index > 0) {
            document.getElementById(`code-${index - 1}`)?.focus();
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').slice(0, 4);
        if (/^\d+$/.test(pastedData)) {
            const newCode = pastedData.split('').concat(['', '', '', '']).slice(0, 4);
            setJoinCode(newCode);
        }
    };

    const joinByCode = async () => {
        const code = joinCode.join('');
        if (code.length !== 4) {
            setMessage('Please enter a 4-digit code');
            return;
        }

        try {
            const { data } = await axios.post(
                `${API}/competitions/join-code`,
                { joinCode: code },
                { withCredentials: true }
            );
            setCurrentLobby(data);
            setMessage('');
        } catch (error) {
            setMessage('Error: ' + (error.response?.data?.message || error.message));
        }
    };

    const handleFormSuccess = (competition) => {
        setShowForm(false);
        setCurrentLobby(competition);
        setMessage(`Competition created! Join code: ${competition.joinCode}`);
    };

    const handleLeaveLobby = () => {
        setCurrentLobby(null);
        setMessage('');
        setJoinCode(['', '', '', '']);
    };

    if (!user) {
        return (
            <div className="body_bg">
                <Header />
                <main className="container py-5 mt-5" id="main-content">
                    <div className="row justify-content-center">
                        <div className="col-md-8 text-center text-white">
                            <h1 className="h2">Please log in to access competitions</h1>
                        </div>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    if (currentLobby) {
        return (
            <div className="body_bg">
                <Header />
                <CompetitionLobby competition={currentLobby} currentUserId={user._id} onLeave={handleLeaveLobby} />
                <Footer />
            </div>
        );
    }

    return (
        <div className="body_bg">
            <Header />
            <main id="main-content">
                <section className="breadcrumb_part" aria-labelledby="competition-heading">
                    <div className="container">
                        <div className="row justify-content-center">
                            <div className="col-lg-6">
                                <div className="breadcrumb_iner">
                                    <h1 id="competition-heading" className="h2">1v1 Coding Battles</h1>
                                    <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                                        <p>Home <span aria-hidden="true">//</span> Competitions</p>
                                    </nav>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section className="pricing_part padding_top" aria-labelledby="create-join-heading">
                    <div className="container">
                        <div className="row justify-content-center mb-4">
                            <div className="col-lg-6">
                                <div className="section_tittle text-center">
                                    <h2 id="create-join-heading">Create or Join a Battle</h2>
                                    <p className="text-warning small mt-2 mb-0">
                                        <strong>Important:</strong> During an active 1v1 battle, any copy‑paste in the code editor
                                        or switching away from the battle page is treated as cheating and will automatically
                                        make you <strong>lose the match</strong>.
                                    </p>
                                </div>
                            </div>
                        </div>
                        <div className="row justify-content-center">
                            {/* Create Competition */}
                            <article className="col-lg-4 col-sm-6 competition-card-wrapper">
                                <div className="single_pricing_part competition-card">
                                    <p className="competition-card-subtitle">Host a Battle</p>
                                    <h3 className="competition-card-title">Create Competition</h3>
                                    <ul className="competition-card-features" aria-label="Features">
                                        <li><span aria-hidden="true">✨</span> Custom problem</li>
                                        <li><span aria-hidden="true">⏱️</span> Set time limit</li>
                                        <li><span aria-hidden="true">🎯</span> Choose difficulty</li>
                                        <li><span aria-hidden="true">🔢</span> 4-digit join code</li>
                                    </ul>
                                    <button
                                        type="button"
                                        onClick={() => setShowForm(true)}
                                        className="btn_1 competition-btn"
                                        aria-label="Open form to create a new competition"
                                    >
                                        Create Now
                                    </button>
                                </div>
                            </article>

                            {/* Join Competition */}
                            <article className="col-lg-4 col-sm-6 competition-card-wrapper">
                                <div className="single_pricing_part competition-card">
                                    <p className="competition-card-subtitle">Join a Battle</p>
                                    <h3 className="competition-card-title">Enter Code</h3>
                                    <div className="mt-4 mb-4">
                                        <label id="join-code-label" className="visually-hidden">
                                            Enter 4-digit competition join code
                                        </label>
                                        <div
                                            className="d-flex justify-content-center competition-join-code-inputs"
                                            role="group"
                                            aria-labelledby="join-code-label"
                                            aria-describedby="join-code-hint"
                                        >
                                            {joinCode.map((digit, index) => (
                                                <input
                                                    key={index}
                                                    id={`code-${index}`}
                                                    type="text"
                                                    inputMode="numeric"
                                                    autoComplete="one-time-code"
                                                    maxLength={1}
                                                    value={digit}
                                                    onChange={(e) => handleJoinCodeChange(index, e.target.value)}
                                                    onKeyDown={(e) => handleKeyDown(index, e)}
                                                    onPaste={handlePaste}
                                                    className="form-control text-center mx-1 competition-code-input"
                                                    aria-label={`Digit ${index + 1} of 4`}
                                                    style={{
                                                        width: '52px',
                                                        minWidth: '52px',
                                                        height: '56px',
                                                        fontSize: '1.5rem',
                                                        fontWeight: 'bold',
                                                        backgroundColor: '#1a1a2e',
                                                        color: '#fff',
                                                        border: '2px solid #6c63ff',
                                                        borderRadius: '8px',
                                                    }}
                                                />
                                            ))}
                                        </div>
                                        <p id="join-code-hint" className="text-center small text-muted mt-2 mb-0">
                                            Enter the 4-digit code shared by the host
                                        </p>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={joinByCode}
                                        className="btn_1 mt-3 competition-btn"
                                        aria-label="Join competition with entered code"
                                    >
                                        Join Battle
                                    </button>
                                </div>
                            </article>
                        </div>

                        {/* Status Message - live region for screen readers */}
                        {message && (
                            <div className="row justify-content-center mt-5" role="region" aria-label="Status">
                                <div className="col-md-8 text-center">
                                    <div
                                        className={`alert competition-message ${message.includes('Error') ? 'alert-danger' : 'alert-info'}`}
                                        role="alert"
                                        aria-live="polite"
                                        aria-atomic="true"
                                    >
                                        {message}
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </section>

                {/* Anti-cheat & Fair Play explanation */}
                <section className="anti_cheat_section py-5" aria-labelledby="anti-cheat-heading">
                    <div className="container">
                        <div className="row justify-content-center mb-4">
                            <div className="col-lg-8">
                                <div className="section_tittle text-center">
                                    <h2 id="anti-cheat-heading">Fair Play & Anti‑Cheat in 1v1 Battles</h2>
                                    <p className="text-muted">
                                        To keep every battle fair and competitive, we use a multi‑layer anti‑cheat system.
                                        By joining a competition, you agree to these rules and monitoring practices.
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="row justify-content-center text-start text-white">
                            <div className="col-lg-10">
                                <article className="mb-4">
                                    <h3 className="h5">1. Frontend detection (on your browser)</h3>
                                    <ul className="mb-2">
                                        <li><strong>Tab & screen focus:</strong> we detect when the competition tab loses focus or is hidden, and how long it stays that way during an active battle.</li>
                                        <li><strong>Copy–paste activity:</strong> we track paste events and large code insertions (size, frequency, timing) inside the code editor to spot “sudden full‑solution” pastes.</li>
                                        <li><strong>Typing & editing patterns:</strong> we collect aggregate typing rhythm and editing operations (no raw keystroke text) to distinguish normal incremental coding from unusual bursts.</li>
                                        <li><strong>Navigation attempts:</strong> leaving or reloading the competition page during an active match is logged and may pause or invalidate the session in extreme cases.</li>
                                    </ul>
                                </article>

                                <article className="mb-4">
                                    <h3 className="h5">2. Backend validation (on our servers)</h3>
                                    <ul className="mb-2">
                                        <li><strong>Secure session binding:</strong> every event is tied to your authenticated account, competition, and device/session so we can reconstruct your full battle timeline.</li>
                                        <li><strong>Event consistency checks:</strong> we validate timestamps, missing heartbeats, and impossible event orders to detect tampering or replayed data.</li>
                                        <li><strong>Submission checks:</strong> each run/submit is validated against your recent edit history and focus events (for example, big code jumps right after long tab‑out periods).</li>
                                    </ul>
                                </article>

                                <article className="mb-4">
                                    <h3 className="h5">3. Behavioral monitoring</h3>
                                    <ul className="mb-2">
                                        <li><strong>Focus & paste profiles:</strong> we compute features such as total hidden time, paste‑to‑typing ratio, and how often large pastes happen.</li>
                                        <li><strong>Solution trajectory:</strong> we look at how your solution evolves (small steps vs instant final code, number of attempts, error patterns).</li>
                                        <li><strong>Risk scoring:</strong> these features are combined into risk scores that determine whether we simply log, warn you, or flag the match for review.</li>
                                    </ul>
                                </article>

                                <article className="mb-4">
                                    <h3 className="h5">4. Code similarity checks</h3>
                                    <ul className="mb-2">
                                        <li><strong>Structure‑first comparison:</strong> we normalize and compare code (tokens and AST structure) between participants and against known solution templates.</li>
                                        <li><strong>Collusion & copy detection:</strong> high structural similarity between different players or with known public solutions is flagged for manual review.</li>
                                    </ul>
                                </article>

                                <article className="mb-4">
                                    <h3 className="h5">5. AI‑based anomaly detection</h3>
                                    <ul className="mb-2">
                                        <li><strong>Pattern analysis:</strong> we use statistical and AI models on behavior + code features to detect sessions that strongly deviate from typical solving patterns.</li>
                                        <li><strong>Review, not instant ban:</strong> AI scores are used to prioritize human review and are never the only reason for disqualification.</li>
                                    </ul>
                                </article>

                                <article className="mb-2">
                                    <h3 className="h5">6. Limits, privacy & fairness</h3>
                                    <ul className="mb-2">
                                        <li><strong>What we do not do:</strong> we do not record your screen, webcam, audio, or store raw clipboard contents or full key logs.</li>
                                        <li><strong>Data minimization:</strong> we collect only the telemetry needed to protect fair play and retain it for a limited period for anti‑cheat and integrity audits.</li>
                                        <li><strong>Human review & appeals:</strong> strong actions (like disqualification) require multiple signals and are subject to manual review and an appeal process.</li>
                                    </ul>
                                </article>
                            </div>
                        </div>
                    </div>
                </section>
            </main>
            <Footer />

            {/* Competition Form Modal */}
            {showForm && (
                <CompetitionForm
                    onClose={() => setShowForm(false)}
                    onSuccess={handleFormSuccess}
                />
            )}
        </div>
    );
}
