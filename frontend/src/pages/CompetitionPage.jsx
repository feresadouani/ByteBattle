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
