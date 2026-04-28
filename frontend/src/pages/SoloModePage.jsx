import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { FaCode, FaGamepad, FaLanguage, FaLock, FaStopwatch } from 'react-icons/fa';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import SoloPagination from '../components/SoloPagination';
import { API_BASE_URL } from '../config/api';
import './SoloModePage.css';

const API = API_BASE_URL;

/** Stages per page in the grid */
const STAGES_PER_PAGE = 10;

const getDifficultyClass = (difficulty) => {
    return difficulty ? `difficulty-${difficulty.toUpperCase()}` : '';
};

export default function SoloModePage() {
    const [stages, setStages] = useState([]);
    const [languages, setLanguages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Filters
    const [languageFilter, setLanguageFilter] = useState('');
    const [currentPage, setCurrentPage] = useState(1);
    const stagesGridRef = useRef(null);

    useEffect(() => {
        setCurrentPage(1);
    }, [languageFilter]);

    useEffect(() => {
        const fetchStages = async () => {
            try {
                if (!languageFilter) return;
                const { data } = await axios.get(`${API}/solo/stages`, {
                    params: { language: languageFilter },
                    withCredentials: true
                });
                setStages(Array.isArray(data) ? data : []);
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load stages');
            } finally {
                setLoading(false);
            }
        };
        fetchStages();
    }, [languageFilter]);

    useEffect(() => {
        const fetchLanguages = async () => {
            try {
                const { data } = await axios.get(`${API}/languages/active`, { withCredentials: true });
                const langs = Array.isArray(data) ? data : [];
                setLanguages(langs);
                if (!languageFilter && langs.length > 0) {
                    setLanguageFilter(langs[0].name || langs[0].displayName || '');
                }
            } catch {
                setLanguages([]);
            }
        };
        fetchLanguages();
    }, [languageFilter]);

    const availableLanguages = useMemo(() => {
        if (languages.length > 0) {
            return languages.map(l => l.name || l.displayName || '').filter(Boolean);
        }
        const fromStages = new Set(stages.map(s => s.language).filter(Boolean));
        return Array.from(fromStages);
    }, [stages, languages]);

    const totalPages = useMemo(() => {
        if (stages.length === 0) return 0;
        return Math.ceil(stages.length / STAGES_PER_PAGE);
    }, [stages.length]);

    useEffect(() => {
        if (totalPages <= 0) return;
        setCurrentPage((p) => Math.min(p, totalPages));
    }, [totalPages]);

    const paginatedStages = useMemo(() => {
        const start = (currentPage - 1) * STAGES_PER_PAGE;
        return stages.slice(start, start + STAGES_PER_PAGE);
    }, [stages, currentPage]);

    const handlePageChange = (page) => {
        const next = Math.max(1, Math.min(page, totalPages || 1));
        setCurrentPage(next);
        try {
            stagesGridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } catch {
            /* ignore */
        }
    };

    return (
        <div className="body_bg solo-section">
            <Header />
            <section className="breadcrumb_part loc-page-hero">
                <div className="container">
                    <div className="row justify-content-center">
                        <div className="col-lg-8">
                            <div className="breadcrumb_iner">
                                <h2>Solo Challenges</h2>
                                <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                                    <p>
                                        <Link to="/">Home</Link>{' '}
                                        <span aria-hidden="true">//</span> Mode{' '}
                                        <span aria-hidden="true">//</span> Solo
                                    </p>
                                </nav>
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
                                <p className="text-muted">Each language has its own progression track. Complete one stage to unlock the next in the same language. Stages are shown {STAGES_PER_PAGE} per page.</p>
                            </div>
                        </div>
                    </div>

                    {!loading && !error && (
                        <div className="row justify-content-center solo-filter-row">
                            <div className="col-lg-8">
                                <div className="filter-section">
                                    <div className="row">
                                        <div className="col-md-12">
                                            <label className="filter-label">Language</label>
                                            <select
                                                className="form-control filter-control"
                                                value={languageFilter}
                                                onChange={(e) => setLanguageFilter(e.target.value)}
                                            >
                                                {languages.map(lang => {
                                                    const value = lang.name || lang.displayName || '';
                                                    if (!value) return null;
                                                    return (
                                                        <option key={lang._id} value={value}>
                                                            {lang.displayName || lang.name}
                                                        </option>
                                                    );
                                                })}
                                                {languages.length === 0 && availableLanguages.map(lang => (
                                                    <option key={lang} value={lang}>{lang}</option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="row solo-stages-grid" ref={stagesGridRef}>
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
                        ) : paginatedStages.length === 0 ? (
                            <div className="col-12 text-center py-5">
                                <p className="text-muted">No stages available for this filter.</p>
                            </div>
                        ) : (
                            paginatedStages.map((stage) => (
                                <div key={stage._id} className="col-md-6 col-lg-4 mb-4 game-card-wrapper">
                                    <div className={`game-card ${getDifficultyClass(stage.difficulty)} ${stage.status === 'LOCKED' ? 'is-locked' : ''}`}>
                                        <div className="card-decoration"></div>
                                        <div className="game-card-content">
                                            <div className="game-card-header">
                                                <span className={`difficulty-badge badge-${stage.difficulty?.toLowerCase() || 'medium'}`}>
                                                    {stage.difficulty || 'EASY'}
                                                </span>
                                                <div className="game-card-icon">
                                                    <FaCode aria-hidden="true" />
                                                </div>
                                            </div>

                                            <h3 className="game-card-title">{stage.title}</h3>

                                            <div className="game-stats">
                                                <div className="stat-item">
                                                    <FaStopwatch aria-hidden="true" />
                                                    <span>{stage.timeLimit || 30} min</span>
                                                </div>
                                                <div className="stat-item">
                                                    <FaLanguage aria-hidden="true" />
                                                    <span>{stage.language || 'Any'}</span>
                                                </div>
                                            </div>

                                            <p className="game-card-desc">
                                                {stage.description ? (stage.description.length > 80 ? stage.description.substring(0, 80) + '...' : stage.description) : 'No description'}
                                            </p>

                                            <div className="d-flex align-items-center justify-content-between gap-2">
                                                <span className={`badge ${stage.status === 'COMPLETED' ? 'badge-success' : stage.status === 'UNLOCKED' ? 'badge-info' : 'badge-secondary'}`}>
                                                    {stage.status}
                                                </span>
                                                {stage.status === 'LOCKED' ? (
                                                    <button type="button" className="play-btn play-btn-disabled" disabled>
                                                        <span>Locked</span>
                                                        <FaLock aria-hidden="true" />
                                                    </button>
                                                ) : (
                                                    <Link to={`/solo/stage/${stage._id}`} className="play-btn">
                                                        <span>{stage.status === 'COMPLETED' ? 'Replay' : 'Play'}</span>
                                                        <FaGamepad aria-hidden="true" />
                                                    </Link>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {!loading && !error && stages.length > 0 && (
                        <div className="row justify-content-center solo-pagination-row">
                            <div className="col-12 col-lg-10">
                                <SoloPagination
                                    currentPage={currentPage}
                                    totalPages={totalPages}
                                    totalItems={stages.length}
                                    pageSize={STAGES_PER_PAGE}
                                    onPageChange={handlePageChange}
                                />
                            </div>
                        </div>
                    )}
                </div>
            </section>
            <Footer />
        </div>
    );
}
