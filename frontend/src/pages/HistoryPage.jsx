import { useEffect, useState } from 'react';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import QuizHistoryCard from '../components/history/QuizHistoryCard';
import CompetitionHistoryCard from '../components/history/CompetitionHistoryCard';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
import './HistoryPage.css';

const API = API_BASE_URL;

export default function HistoryPage() {
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState('competitions'); // Default to competitions
    const [quizResults, setQuizResults] = useState([]);
    const [competitions, setCompetitions] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [languages, setLanguages] = useState([]);

    // Competition filters
    const [compResultFilter, setCompResultFilter] = useState('all'); // all, win, loss
    const [compLanguageFilter, setCompLanguageFilter] = useState('');
    const [compDifficultyFilter, setCompDifficultyFilter] = useState('all');

    // Quiz filters
    const [quizLanguageFilter, setQuizLanguageFilter] = useState('');

    // Fetch quiz results
    const fetchQuizResults = async () => {
        setLoading(true);
        setError(null);
        try {
            const { data } = await axios.get(`${API}/quiz/user/history`, {
                withCredentials: true,
            });
            // Sort by date (newest first)
            const sorted = Array.isArray(data) 
                ? data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
                : [];
            setQuizResults(sorted);
        } catch (err) {
            setError('Failed to load quiz history');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    // Fetch competitions - only finished ones
    const fetchCompetitions = async () => {
        setLoading(true);
        setError(null);
        try {
            const { data } = await axios.get(`${API}/competitions/my/all`, {
                withCredentials: true,
            });
            
            // Filter only finished competitions and sort by date (newest first)
            const finished = Array.isArray(data) 
                ? data.filter(comp => comp.status === 'FINISHED' && comp.endedAt)
                : [];
            
            const sorted = finished.sort((a, b) => {
                const dateA = new Date(b.endedAt);
                const dateB = new Date(a.endedAt);
                return dateA - dateB;
            });
            setCompetitions(sorted);
        } catch (err) {
            setError('Failed to load competition history');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    // Fetch languages
    const fetchLanguages = async () => {
        try {
            const { data } = await axios.get(`${API}/languages`, {
                withCredentials: true,
            });
            setLanguages(Array.isArray(data) ? data : []);
        } catch (err) {
            console.error('Failed to load languages');
        }
    };

    // Fetch data when tab changes
    useEffect(() => {
        fetchLanguages(); // Always fetch languages
        if (activeTab === 'quizzes') {
            fetchQuizResults();
        } else {
            fetchCompetitions();
        }
    }, [activeTab]);

    // Filter competitions based on filters
    const getFilteredCompetitions = () => {
        return competitions.filter((comp) => {
            // Result filter
            if (compResultFilter !== 'all') {
                const resultText = !comp.winnerId ? 'draw' : comp.winnerId === user?._id ? 'win' : 'loss';
                if (resultText !== compResultFilter) return false;
            }

            // Language filter
            if (compLanguageFilter && comp.language !== compLanguageFilter) return false;

            // Difficulty filter
            if (compDifficultyFilter !== 'all' && comp.difficulty?.toUpperCase() !== compDifficultyFilter) return false;

            return true;
        });
    };

    // Filter quizzes based on language
    const getFilteredQuizzes = () => {
        return quizResults.filter((quiz) => {
            if (quizLanguageFilter && quiz.quiz?.language !== quizLanguageFilter) return false;
            return true;
        });
    };

    // Get unique languages from competitions and quizzes
    const getAvailableLanguages = () => {
        const langs = new Set();
        
        competitions.forEach(comp => {
            if (comp.language) langs.add(comp.language);
        });
        
        quizResults.forEach(quiz => {
            if (quiz.quiz?.language) langs.add(quiz.quiz.language);
        });

        return Array.from(langs).sort();
    };

    // Get unique difficulties from competitions
    const getAvailableDifficulties = () => {
        const diffs = new Set();
        competitions.forEach(comp => {
            if (comp.difficulty) diffs.add(comp.difficulty.toUpperCase());
        });
        return Array.from(diffs).sort();
    };

    const formatEmptyMessage = () => {
        return activeTab === 'quizzes' 
            ? 'No quiz history available. Take a quiz to see your results here!'
            : 'No completed competitions yet. Join a competition and finish it to see results here!';
    };

    return (
        <div className="history-page">
            <Header />
            <main className="history-main">
                <div className="container">
                    <div className="history-container">
                        <h1 className="history-title">History</h1>
                        
                        {/* Tabs */}
                        <div className="history-tabs">
                            <button
                                className={`tab-button ${activeTab === 'competitions' ? 'active' : ''}`}
                                onClick={() => setActiveTab('competitions')}
                            >
                                Competitions
                            </button>
                            <button
                                className={`tab-button ${activeTab === 'quizzes' ? 'active' : ''}`}
                                onClick={() => setActiveTab('quizzes')}
                            >
                                Quizzes
                            </button>
                        </div>

                        {/* Filters */}
                        <div className="history-filters">
                            {activeTab === 'competitions' ? (
                                <>
                                    {/* Win/Loss Filter */}
                                    <div className="filter-group">
                                        <label>Result</label>
                                        <select
                                            value={compResultFilter}
                                            onChange={(e) => setCompResultFilter(e.target.value)}
                                        >
                                            <option value="all">All Results</option>
                                            <option value="win">Wins</option>
                                            <option value="loss">Losses</option>
                                        </select>
                                    </div>

                                    {/* Language Filter */}
                                    <div className="filter-group">
                                        <label>Language</label>
                                        <select
                                            value={compLanguageFilter}
                                            onChange={(e) => setCompLanguageFilter(e.target.value)}
                                        >
                                            <option value="">All Languages</option>
                                            {getAvailableLanguages().map((lang) => (
                                                <option key={lang} value={lang}>
                                                    {lang}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Difficulty Filter */}
                                    <div className="filter-group">
                                        <label>Difficulty</label>
                                        <select
                                            value={compDifficultyFilter}
                                            onChange={(e) => setCompDifficultyFilter(e.target.value)}
                                        >
                                            <option value="all">All Difficulties</option>
                                            {getAvailableDifficulties().map((diff) => (
                                                <option key={diff} value={diff}>
                                                    {diff}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Clear Filters Button */}
                                    {(compResultFilter !== 'all' || compLanguageFilter || compDifficultyFilter !== 'all') && (
                                        <button
                                            className="clear-filters-btn"
                                            onClick={() => {
                                                setCompResultFilter('all');
                                                setCompLanguageFilter('');
                                                setCompDifficultyFilter('all');
                                            }}
                                        >
                                            Clear Filters
                                        </button>
                                    )}
                                </>
                            ) : (
                                <>
                                    {/* Quiz Language Filter */}
                                    <div className="filter-group">
                                        <label>Language</label>
                                        <select
                                            value={quizLanguageFilter}
                                            onChange={(e) => setQuizLanguageFilter(e.target.value)}
                                        >
                                            <option value="">All Languages</option>
                                            {getAvailableLanguages().map((lang) => (
                                                <option key={lang} value={lang}>
                                                    {lang}
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {/* Clear Filters Button */}
                                    {quizLanguageFilter && (
                                        <button
                                            className="clear-filters-btn"
                                            onClick={() => setQuizLanguageFilter('')}
                                        >
                                            Clear Filters
                                        </button>
                                    )}
                                </>
                            )}
                        </div>
                        <div className="history-content">
                            {loading ? (
                                <div className="history-loading">
                                    <div className="loading-spinner"></div>
                                    <span>Loading...</span>
                                </div>
                            ) : error ? (
                                <div className="history-error">
                                    <span className="error-icon">⚠️</span>
                                    <p>{error}</p>
                                </div>
                            ) : (
                                <>
                                    {activeTab === 'quizzes' ? (
                                        <div className="history-list">
                                            {getFilteredQuizzes().length === 0 ? (
                                                <div className="empty-state">
                                                    <span className="empty-icon">📝</span>
                                                    <p>{formatEmptyMessage()}</p>
                                                </div>
                                            ) : (
                                                getFilteredQuizzes().map((result) => (
                                                    <QuizHistoryCard 
                                                        key={result._id} 
                                                        result={result} 
                                                    />
                                                ))
                                            )}
                                        </div>
                                    ) : (
                                        <div className="history-list">
                                            {getFilteredCompetitions().length === 0 ? (
                                                <div className="empty-state">
                                                    <span className="empty-icon">🏆</span>
                                                    <p>{formatEmptyMessage()}</p>
                                                </div>
                                            ) : (
                                                getFilteredCompetitions().map((competition) => (
                                                    <CompetitionHistoryCard 
                                                        key={competition._id} 
                                                        competition={competition}
                                                        currentUserId={user?._id}
                                                    />
                                                ))
                                            )}
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
}
