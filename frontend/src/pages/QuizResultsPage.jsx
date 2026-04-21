import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import './Quiz.css';

const API = API_BASE_URL;

export default function QuizResultsPage() {
    const { resultId } = useParams();
    const navigate = useNavigate();

    const [result, setResult] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [expandedQuestion, setExpandedQuestion] = useState(null);

    useEffect(() => {
        const fetchResult = async () => {
            try {
                const { data } = await axios.get(`${API}/quiz/result/${resultId}`, {
                    withCredentials: true,
                });
                setResult(data);
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load results');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchResult();
    }, [resultId]);

    const toggleExpandQuestion = (index) => {
        setExpandedQuestion(expandedQuestion === index ? null : index);
    };

    if (loading) {
        return (
            <div className="quiz-page">
                <Header />
                <main className="quiz-main">
                    <div className="container">
                        <div className="quiz-loading">
                            <span>Loading Results...</span>
                        </div>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    if (error || !result) {
        return (
            <div className="quiz-page">
                <Header />
                <main className="quiz-main">
                    <div className="container">
                        <div className="alert alert-danger" role="alert">
                            {error || 'Results not found'}
                        </div>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    const scorePercent = Math.round((result.score / result.totalQuestions) * 100);
    const isHighScore = scorePercent >= 80;
    const timeMinutes = Math.floor(result.timeSpent / 60);
    const timeSeconds = result.timeSpent % 60;

    const getPerformanceMessage = () => {
        if (scorePercent >= 90) return 'Outstanding! 🎉';
        if (scorePercent >= 80) return 'Excellent! 👏';
        if (scorePercent >= 70) return 'Good job! 👍';
        if (scorePercent >= 60) return 'Not bad! 💪';
        return 'Keep practicing! 📚';
    };

    return (
        <div className={`quiz-page ${isHighScore ? 'celebrate' : ''}`}>
            {isHighScore && (
                <div className="confetti-container">
                    {[...Array(50)].map((_, i) => (
                        <div key={i} className={`confetti piece-${i % 10}`}></div>
                    ))}
                </div>
            )}
            <Header />
            <main className="quiz-main">
                <div className="container">
                    <div className="quiz-results-container">
                        <div className="results-header">
                            <div className="score-circle">
                                <div className="score-inner">
                                    <div className="score-value">{result.score}</div>
                                    <div className="score-total">of {result.totalQuestions}</div>
                                </div>
                                <svg viewBox="0 0 100 100" className="score-svg">
                                    <circle
                                        cx="50"
                                        cy="50"
                                        r="40"
                                        className={`score-ring ${
                                            scorePercent >= 80 ? 'excellent' : scorePercent >= 60 ? 'good' : 'fair'
                                        }`}
                                        style={{
                                            strokeDasharray: `${(scorePercent / 100) * 251}px 251px`,
                                        }}
                                    />
                                </svg>
                            </div>
                            <div className="results-message">
                                <h1>{getPerformanceMessage()}</h1>
                                <p className="score-percentage">{scorePercent}% Correct</p>
                            </div>
                        </div>

                        <div className="results-stats">
                            <div className="stat-card">
                                <div className="stat-value">{result.score}</div>
                                <div className="stat-label">Correct Answers</div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-value">{result.totalQuestions - result.score}</div>
                                <div className="stat-label">Incorrect Answers</div>
                            </div>
                            <div className="stat-card">
                                <div className="stat-value">
                                    {timeMinutes}:{timeSeconds.toString().padStart(2, '0')}
                                </div>
                                <div className="stat-label">Time Taken</div>
                            </div>
                        </div>

                        <div className="results-review">
                            <h2>Review Your Answers</h2>
                            <div className="questions-review-list">
                                {result.quiz.questions.map((question, index) => {
                                    const userAnswer = result.answers[index];
                                    const isCorrect = userAnswer?.isCorrect;
                                    const selectedOption = userAnswer?.selectedAnswer;

                                    return (
                                        <div key={index} className="review-question-item">
                                            <button
                                                className={`review-question-header ${isCorrect ? 'correct' : 'incorrect'}`}
                                                onClick={() => toggleExpandQuestion(index)}
                                            >
                                                <span className="review-question-number">Question {index + 1}</span>
                                                <span className={`review-status ${isCorrect ? 'correct' : 'incorrect'}`}>
                                                    {isCorrect ? '✓ Correct' : '✗ Incorrect'}
                                                </span>
                                            </button>

                                            {expandedQuestion === index && (
                                                <div className="review-question-details">
                                                    <p className="review-question-text">
                                                        <strong>{question.question}</strong>
                                                    </p>
                                                    <div className="review-options">
                                                        {question.options.map((option, optionIndex) => {
                                                            const isSelected = optionIndex === selectedOption;
                                                            const isCorrectOption = optionIndex === question.correctAnswer;

                                                            return (
                                                                <div
                                                                    key={optionIndex}
                                                                    className={`review-option ${
                                                                        isCorrectOption
                                                                            ? 'correct-answer'
                                                                            : isSelected && !isCorrect
                                                                            ? 'wrong-answer'
                                                                            : ''
                                                                    }`}
                                                                >
                                                                    <span className="option-letter">
                                                                        {String.fromCharCode(65 + optionIndex)}.
                                                                    </span>
                                                                    <span className="option-content">{option}</span>
                                                                    {isCorrectOption && (
                                                                        <span className="option-badge correct">✓ Correct</span>
                                                                    )}
                                                                    {isSelected && !isCorrect && (
                                                                        <span className="option-badge incorrect">✗ Your answer</span>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                    {question.explanation && (
                                                        <div className="review-explanation">
                                                            <strong>Explanation:</strong>
                                                            <p>{question.explanation}</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="results-actions">
                            <button className="btn-retake" onClick={() => navigate('/quiz')}>
                                Take Another Quiz
                            </button>
                            <button className="btn-home" onClick={() => navigate('/')}>
                                Go to Home
                            </button>
                        </div>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
}
