import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useSearchParams } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import CompetitionForm from '../components/CompetitionForm';
import CompetitionLobby from '../components/CompetitionLobby';
import { API_BASE_URL } from '../config/api';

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
                <div className="container py-5 mt-5">
                    <div className="row justify-content-center">
                        <div className="col-md-8 text-center text-white">
                            <h2>Please log in to access competitions</h2>
                        </div>
                    </div>
                </div>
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
            <section className="breadcrumb_part">
                <div className="container">
                    <div className="row justify-content-center">
                        <div className="col-lg-6">
                            <div className="breadcrumb_iner">
                                <h2>1v1 Coding Battles</h2>
                                <div className="breadcrumb_iner_item">
                                    <p>Home <span>//</span> Competitions</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="pricing_part padding_top">
                <div className="container">
                    <div className="row justify-content-center">
                        <div className="col-lg-6">
                            <div className="section_tittle text-center">
                                <h2>Create or Join a Battle</h2>
                            </div>
                        </div>
                    </div>
                    <div className="row justify-content-center">
                        {/* Create Competition */}
                        <div className="col-lg-4 col-sm-6">
                            <div className="single_pricing_part">
                                <p>Host a Battle</p>
                                <h3>Create Competition</h3>
                                <ul>
                                    <li>✨ Custom problem</li>
                                    <li>⏱️ Set time limit</li>
                                    <li>🎯 Choose difficulty</li>
                                    <li>🔢 4-digit join code</li>
                                </ul>
                                <button onClick={() => setShowForm(true)} className="btn_1">
                                    Create Now
                                </button>
                            </div>
                        </div>

                        {/* Join Competition */}
                        <div className="col-lg-4 col-sm-6">
                            <div className="single_pricing_part">
                                <p>Join a Battle</p>
                                <h3>Enter Code</h3>
                                <div className="mt-4 mb-4">
                                    <div className="d-flex justify-content-center">
                                        {joinCode.map((digit, index) => (
                                            <input
                                                key={index}
                                                id={`code-${index}`}
                                                type="text"
                                                maxLength="1"
                                                value={digit}
                                                onChange={(e) => handleJoinCodeChange(index, e.target.value)}
                                                onKeyDown={(e) => handleKeyDown(index, e)}
                                                onPaste={handlePaste}
                                                className="form-control text-center mx-1"
                                                style={{
                                                    width: '50px',
                                                    height: '60px',
                                                    fontSize: '24px',
                                                    fontWeight: 'bold',
                                                    backgroundColor: '#1a1a2e',
                                                    color: 'white',
                                                    border: '2px solid #4a4a6e',
                                                }}
                                            />
                                        ))}
                                    </div>
                                </div>
                                <button onClick={joinByCode} className="btn_1 mt-3">
                                    Join Battle
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* Status Message */}
                    {message && (
                        <div className="row justify-content-center mt-5">
                            <div className="col-md-8 text-center">
                                <div className={`alert ${message.includes('Error') ? 'alert-danger' : 'alert-info'}`}>
                                    {message}
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            </section>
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
