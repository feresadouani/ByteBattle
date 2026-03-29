import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import './SoloModePage.css';

const API = API_BASE_URL;

const getDifficultyClass = (difficulty) => {
    return difficulty ? `difficulty-${difficulty.toUpperCase()}` : '';
};

export default function SoloModePage() {
    const [challenges, setChallenges] = useState([]);
    const [languages, setLanguages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Filters
    const [difficultyFilter, setDifficultyFilter] = useState('ALL');
    const [languageFilter, setLanguageFilter] = useState('ALL');

    useEffect(() => {
        const fetchChallenges = async () => {
            try {
                const { data } = await axios.get(`${API}/challenges`, { withCredentials: true });
                setChallenges(Array.isArray(data) ? data : []);
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load challenges');
            } finally {
                setLoading(false);
            }
        };
        fetchChallenges();
    }, []);

    useEffect(() => {
        const fetchLanguages = async () => {
            try {
                const { data } = await axios.get(`${API}/languages/active`, { withCredentials: true });
                setLanguages(Array.isArray(data) ? data : []);
            } catch {
                setLanguages([]);
            }
        };
        fetchLanguages();
    }, []);

    const availableLanguages = useMemo(() => {
        if (languages.length > 0) {
            return ['ALL', ...languages.map(l => l.name || l.displayName || '').filter(Boolean)];
        }
        const fromChallenges = new Set(challenges.map(c => c.language).filter(Boolean));
        return ['ALL', ...Array.from(fromChallenges)];
    }, [challenges, languages]);

    const filteredChallenges = useMemo(() => {
        return challenges.filter(challenge => {
            const difficultyMatch = difficultyFilter === 'ALL' || (challenge.difficulty && challenge.difficulty.toUpperCase() === difficultyFilter);
            const languageMatch = languageFilter === 'ALL' || (challenge.language && challenge.language === languageFilter);
            return difficultyMatch && languageMatch;
        });
    }, [challenges, difficultyFilter, languageFilter]);

    return (
        <div className="body_bg solo-section">
            <Header />
            <section className="breadcrumb_part">
                <div className="container">
                    <div className="row justify-content-center">
                        <div className="col-lg-6">
                            <div className="breadcrumb_iner">
                                <h2>Solo Challenges</h2>
                                <div className="breadcrumb_iner_item">
                                    <p>Home <span>//</span> Mode <span>//</span> Solo</p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            <section className="section_padding solo-section-content">
                <div className="container">
                    <div className="row justify-content-center solo-arena-row">
                        <div className="col-lg-8">
                            <div className="section_tittle text-center solo-section-tittle">
                                <h2 className="text-white" style={{ textShadow: '0 0 10px rgba(64,196,255,0.5)' }}>CHALLENGE ARENA</h2>
                                <p className="text-muted">Select your battle. Prove your skill. Dominate the leaderboard.</p>
                            </div>
                        </div>
                    </div>

                    {!loading && !error && (
                        <div className="row justify-content-center solo-filter-row">
                            <div className="col-lg-8">
                                <div className="filter-section">
                                    <div className="row">
                                        <div className="col-md-6 mb-3 mb-md-0">
                                            <label className="filter-label">Difficulty</label>
                                            <select
                                                className="form-control filter-control"
                                                value={difficultyFilter}
                                                onChange={(e) => setDifficultyFilter(e.target.value)}
                                            >
                                                <option value="ALL">All Difficulties</option>
                                                <option value="EASY">Easy</option>
                                                <option value="MEDIUM">Medium</option>
                                                <option value="HARD">Hard</option>
                                            </select>
                                        </div>
                                        <div className="col-md-6">
                                            <label className="filter-label">Language</label>
                                            <select
                                                className="form-control filter-control"
                                                value={languageFilter}
                                                onChange={(e) => setLanguageFilter(e.target.value)}
                                            >
                                                <option value="ALL">All Languages</option>
                                                {languages.map(lang => {
                                                    const value = lang.name || lang.displayName || '';
                                                    if (!value) return null;
                                                    return (
                                                        <option key={lang._id} value={value}>
                                                            {lang.displayName || lang.name}
                                                        </option>
                                                    );
                                                })}
                                                {languages.length === 0 && availableLanguages.filter(l => l !== 'ALL').map(lang => (
                                                    <option key={lang} value={lang}>{lang}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="row">
                        {loading ? (
                            <div className="col-12 text-center py-5">
                                <div className="spinner-border text-primary" role="status">
                                    <span className="visually-hidden">Loading...</span>
                                </div>
                            </div>
                        ) : error ? (
                            <div className="col-12 text-center text-danger py-5">
                                <p>{error}</p>
                            </div>
                        ) : filteredChallenges.length === 0 ? (
                            <div className="col-12 text-center py-5">
                                <p className="text-muted">No challenges match your filters. The arena is quiet.</p>
                            </div>
                        ) : (
                            filteredChallenges.map((challenge) => (
                                <div key={challenge._id} className="col-md-6 col-lg-4 mb-4 game-card-wrapper">
                                    <div className={`game-card ${getDifficultyClass(challenge.difficulty)}`}>
                                        <div className="card-decoration"></div>
                                        <div className="game-card-content">
                                            <div className="game-card-header">
                                                <span className={`difficulty-badge badge-${challenge.difficulty?.toLowerCase() || 'medium'}`}>
                                                    {challenge.difficulty || 'MEDIUM'}
                                                </span>
                                                <div className="game-card-icon">
                                                    <i className="fas fa-code"></i>
                                                </div>
                                            </div>

                                            <h3 className="game-card-title">{challenge.name}</h3>

                                            <div className="game-stats">
                                                <div className="stat-item">
                                                    <i className="fas fa-stopwatch"></i>
                                                    <span>{challenge.timeLimit || 30} min</span>
                                                </div>
                                                <div className="stat-item">
                                                    <i className="fas fa-language"></i>
                                                    <span>{challenge.language || 'Any'}</span>
                                                </div>
                                            </div>

                                            <p className="game-card-desc">
                                                {challenge.aim ? (challenge.aim.length > 80 ? challenge.aim.substring(0, 80) + '...' : challenge.aim) : 'No description'}
                                            </p>

                                            <Link to={`/solo/${challenge._id}`} className="play-btn">
                                                <span>Start Challenge</span>
                                                <i className="fas fa-gamepad"></i>
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>
            </section>
            <Footer />
        </div>
    );
}
