import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import './Quiz.css';

const API = API_BASE_URL;

export default function QuizSetupPage() {
    const navigate = useNavigate();
    const [languages, setLanguages] = useState([]);
    const [selectedLanguage, setSelectedLanguage] = useState('');
    const [selectedDifficulty, setSelectedDifficulty] = useState('medium');
    const [numberOfQuestions, setNumberOfQuestions] = useState(10);
    const [loading, setLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [error, setError] = useState(null);

    const loadingMessages = [
        "Designing your custom challenge...",
        "Selecting the perfect questions...",
        "Crafting tricky options...",
        "Consulting the AI experts...",
        "Preparing your coding environment...",
        "Generating code snippets...",
        `Finalizing the ${numberOfQuestions}-question set...`
    ];

    useEffect(() => {
        let messageInterval;
        if (loading) {
            setLoadingMessage(loadingMessages[0]);
            let index = 1;
            messageInterval = setInterval(() => {
                setLoadingMessage(loadingMessages[index % loadingMessages.length]);
                index++;
            }, 2500);
        }
        return () => clearInterval(messageInterval);
    }, [loading]);

    useEffect(() => {
        const fetchLanguages = async () => {
            try {
                const { data } = await axios.get(`${API}/languages/active`, { withCredentials: true });
                const languageArray = Array.isArray(data) ? data : [];
                setLanguages(languageArray);
                if (languageArray.length > 0) {
                    setSelectedLanguage(languageArray[0].name);
                }
            } catch (err) {
                setError('Failed to load languages');
                console.error(err);
            }
        };
        fetchLanguages();
    }, []);

    const handleStartQuiz = async () => {
        if (!selectedLanguage) {
            setError('Please select a language');
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const { data } = await axios.post(
                `${API}/quiz/generate`,
                { 
                    language: selectedLanguage,
                    difficulty: selectedDifficulty,
                    numQuestions: parseInt(numberOfQuestions)
                },
                { withCredentials: true }
            );
            navigate(`/quiz/${data._id}`);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to generate quiz');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="quiz-page">
            <Header />
            <main className="quiz-main">
                <div className="container">
                    <div className="quiz-setup-container">
                        <div className="quiz-setup-card">
                            <h1 className="quiz-setup-title">AI-Powered Quiz</h1>
                            <p className="quiz-setup-subtitle">
                                Test your knowledge with {numberOfQuestions} AI-generated questions
                            </p>

                            <div className="quiz-setup-form">
                                <div className="form-group">
                                    <label htmlFor="language-select" className="form-label">
                                        Select Programming Language
                                    </label>
                                    <select
                                        id="language-select"
                                        className="form-control"
                                        value={selectedLanguage}
                                        onChange={(e) => setSelectedLanguage(e.target.value)}
                                        disabled={loading}
                                    >
                                        <option value="">-- Choose a language --</option>
                                        {languages.map((lang) => (
                                            <option key={lang._id} value={lang.name}>
                                                {lang.name}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="form-group" style={{ marginTop: '1rem' }}>
                                    <label htmlFor="difficulty-select" className="form-label">
                                        Select Difficulty
                                    </label>
                                    <select
                                        id="difficulty-select"
                                        className="form-control"
                                        value={selectedDifficulty}
                                        onChange={(e) => setSelectedDifficulty(e.target.value)}
                                        disabled={loading}
                                    >
                                        <option value="easy">Easy</option>
                                        <option value="medium">Medium</option>
                                        <option value="hard">Hard</option>
                                    </select>
                                </div>

                                <div className="form-group" style={{ marginTop: '1rem' }}>
                                    <label htmlFor="questions-select" className="form-label">
                                        Number of Questions
                                    </label>
                                    <select
                                        id="questions-select"
                                        className="form-control"
                                        value={numberOfQuestions}
                                        onChange={(e) => setNumberOfQuestions(e.target.value)}
                                        disabled={loading}
                                    >
                                        <option value="10">10 Questions</option>
                                        <option value="20">20 Questions</option>
                                        <option value="30">30 Questions</option>
                                    </select>
                                </div>

                                {error && (
                                    <div className="alert alert-danger" role="alert">
                                        {error}
                                    </div>
                                )}

                                <div className="quiz-info-box">
                                    <h3 className="info-title">Quiz Details</h3>
                                    <ul className="info-list">
                                        <li>📝 <strong>{numberOfQuestions} Questions</strong> - Multiple choice format</li>
                                        <li>⏱️ <strong>{Math.ceil(numberOfQuestions * 1.5)} Minutes</strong> - Time limit for completion</li>
                                        <li>📊 <strong>Choose Level</strong> - Easy, Medium, or Hard</li>
                                        <li>🤖 <strong>AI-Generated</strong> - Powered by Google Gemini</li>
                                    </ul>
                                </div>

                                <button
                                    className="btn-start-quiz"
                                    onClick={handleStartQuiz}
                                    disabled={loading || !selectedLanguage}
                                >
                                    {loading ? (
                                        <div className="loading-content">
                                            <span className="loading-spinner"></span>
                                            {loadingMessage}
                                        </div>
                                    ) : 'Start Quiz'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
}
