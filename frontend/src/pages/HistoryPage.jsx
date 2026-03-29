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

    // Fetch data when tab changes
    useEffect(() => {
        if (activeTab === 'quizzes') {
            fetchQuizResults();
        } else {
            fetchCompetitions();
        }
    }, [activeTab]);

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

                        {/* Content */}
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
                                            {quizResults.length === 0 ? (
                                                <div className="empty-state">
                                                    <span className="empty-icon">📝</span>
                                                    <p>{formatEmptyMessage()}</p>
                                                </div>
                                            ) : (
                                                quizResults.map((result) => (
                                                    <QuizHistoryCard 
                                                        key={result._id} 
                                                        result={result} 
                                                    />
                                                ))
                                            )}
                                        </div>
                                    ) : (
                                        <div className="history-list">
                                            {competitions.length === 0 ? (
                                                <div className="empty-state">
                                                    <span className="empty-icon">🏆</span>
                                                    <p>{formatEmptyMessage()}</p>
                                                </div>
                                            ) : (
                                                competitions.map((competition) => (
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
