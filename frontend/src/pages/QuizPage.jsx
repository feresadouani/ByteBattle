import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
import './Quiz.css';

const API = API_BASE_URL;

export default function QuizPage() {
    const { quizId } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();

    const [quiz, setQuiz] = useState(null);
    const [answers, setAnswers] = useState({});
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [timeLeft, setTimeLeft] = useState(15 * 60);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const startTimeRef = useRef(Date.now());

    useEffect(() => {
        const fetchQuiz = async () => {
            try {
                const { data } = await axios.get(`${API}/quiz/${quizId}`, { withCredentials: true });
                setQuiz(data);
                
                // Load saved progress from localStorage
                const savedProgress = localStorage.getItem(`quiz_progress_${quizId}`);
                if (savedProgress) {
                    const { answers: savedAnswers, currentIndex, timeLeft: savedTime, startTime } = JSON.parse(savedProgress);
                    setAnswers(savedAnswers);
                    setCurrentQuestionIndex(currentIndex);
                    // Calculate remaining time based on when quiz started
                    const elapsed = Math.floor((Date.now() - startTime) / 1000);
                    const remaining = Math.max(0, (15 * 60) - elapsed);
                    setTimeLeft(Math.min(savedTime, remaining));
                    startTimeRef.current = startTime;
                } else {
                    const initialAnswers = {};
                    data.questions.forEach((q) => {
                        initialAnswers[q.id] = null;
                    });
                    setAnswers(initialAnswers);
                    startTimeRef.current = Date.now();
                }
            } catch (err) {
                setError(err.response?.data?.message || 'Failed to load quiz');
                console.error(err);
            } finally {
                setLoading(false);
            }
        };
        fetchQuiz();
    }, [quizId]);

    useEffect(() => {
        if (!quiz || submitting) return;

        const timer = setInterval(() => {
            setTimeLeft((prev) => {
                if (prev <= 1) {
                    clearInterval(timer);
                    handleSubmitQuiz();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(timer);
    }, [quiz, submitting]);

    // Save progress to localStorage whenever state changes
    useEffect(() => {
        if (quiz && !submitting) {
            localStorage.setItem(`quiz_progress_${quizId}`, JSON.stringify({
                answers,
                currentIndex: currentQuestionIndex,
                timeLeft,
                startTime: startTimeRef.current,
            }));
        }
    }, [answers, currentQuestionIndex, timeLeft, quiz, quizId, submitting]);

    const handleAnswerSelect = (optionIndex) => {
        const currentQuestion = quiz.questions[currentQuestionIndex];
        setAnswers({
            ...answers,
            [currentQuestion.id]: optionIndex,
        });
    };

    const handlePreviousQuestion = () => {
        if (currentQuestionIndex > 0) {
            setCurrentQuestionIndex(currentQuestionIndex - 1);
        }
    };

    const handleNextQuestion = () => {
        if (currentQuestionIndex < quiz.questions.length - 1) {
            setCurrentQuestionIndex(currentQuestionIndex + 1);
        }
    };

    const handleSubmitQuiz = async () => {
        setSubmitting(true);
        const timeSpent = Math.round((Date.now() - startTimeRef.current) / 1000);

        try {
            const submissionAnswers = quiz.questions.map((q) => ({
                questionId: q.id,
                selectedAnswer: answers[q.id] !== null ? answers[q.id] : -1,
            }));

            const { data } = await axios.post(
                `${API}/quiz/submit`,
                {
                    userId: user._id,
                    quizId: quizId,
                    answers: submissionAnswers,
                    timeSpent: timeSpent,
                },
                { withCredentials: true }
            );

            navigate(`/quiz/results/${data._id}`);
            // Clear saved progress after successful submission
            localStorage.removeItem(`quiz_progress_${quizId}`);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to submit quiz');
            console.error(err);
            setSubmitting(false);
        }
    };

    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const isTimeWarning = timeLeft < 300;

    if (loading) {
        return (
            <div className="quiz-page">
                <Header />
                <main className="quiz-main">
                    <div className="container">
                        <div className="quiz-loading">
                            <span>Loading Quiz...</span>
                        </div>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    if (error || !quiz) {
        return (
            <div className="quiz-page">
                <Header />
                <main className="quiz-main">
                    <div className="container">
                        <div className="alert alert-danger" role="alert">
                            {error || 'Quiz not found'}
                        </div>
                    </div>
                </main>
                <Footer />
            </div>
        );
    }

    const currentQuestion = quiz.questions[currentQuestionIndex];
    const answeredCount = Object.values(answers).filter((a) => a !== null).length;
    const progressPercent = (answeredCount / quiz.questions.length) * 100;

    return (
        <div className="quiz-page">
            <Header />
            <main className="quiz-main">
                <div className="container">
                    <div className="quiz-container">
                        <div className="quiz-header">
                            <div className="quiz-header-left">
                                <h2>Quiz in Progress</h2>
                                <p className="question-counter">
                                    Question {currentQuestionIndex + 1} of {quiz.questions.length}
                                </p>
                            </div>
                            <div className={`timer ${isTimeWarning ? 'warning' : ''}`}>
                                <div className="timer-value">{formatTime(timeLeft)}</div>
                                <div className="timer-label">Time Left</div>
                            </div>
                        </div>

                        <div className="progress-section">
                            <div className="progress-bar-container">
                                <div
                                    className="progress-bar-fill"
                                    style={{ width: `${progressPercent}%` }}
                                />
                            </div>
                            <p className="progress-text">
                                {answeredCount} of {quiz.questions.length} answered
                            </p>
                        </div>

                        <div className="quiz-question-section">
                            <div className="question-content">
                                <h3 className="question-text">{currentQuestion.question}</h3>
                                <p className="question-description">
                                    Select the correct answer from the options below.
                                </p>
                            </div>

                            <div className="options-grid">
                                {currentQuestion.options.map((option, index) => (
                                    <button
                                        key={index}
                                        className={`option-button ${
                                            answers[currentQuestion.id] === index ? 'selected' : ''
                                        }`}
                                        onClick={() => handleAnswerSelect(index)}
                                        disabled={submitting}
                                    >
                                        <span className="option-label">
                                            {String.fromCharCode(65 + index)}.
                                        </span>
                                        <span className="option-text">{option}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="quiz-navigation">
                            <button
                                className="btn-nav"
                                onClick={handlePreviousQuestion}
                                disabled={currentQuestionIndex === 0 || submitting}
                            >
                                ← Previous
                            </button>

                            {currentQuestionIndex < quiz.questions.length - 1 ? (
                                <button
                                    className="btn-nav"
                                    onClick={handleNextQuestion}
                                    disabled={submitting}
                                >
                                    Next →
                                </button>
                            ) : (
                                <button
                                    className="btn-submit"
                                    onClick={handleSubmitQuiz}
                                    disabled={submitting}
                                >
                                    {submitting ? 'Submitting...' : 'Submit Quiz'}
                                </button>
                            )}
                        </div>

                        <div className="question-navigator">
                            <div className="navigator-title">Questions</div>
                            <div className="navigator-grid">
                                {quiz.questions.map((_, index) => (
                                    <button
                                        key={index}
                                        className={`navigator-btn ${
                                            index === currentQuestionIndex ? 'current' : ''
                                        } ${answers[quiz.questions[index].id] !== null ? 'answered' : ''}`}
                                        onClick={() => setCurrentQuestionIndex(index)}
                                        title={`Question ${index + 1}`}
                                        disabled={submitting}
                                    >
                                        {index + 1}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </main>
            <Footer />
        </div>
    );
}
