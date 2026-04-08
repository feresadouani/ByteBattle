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
    const [timeLeft, setTimeLeft] = useState(null); // will be initialized to quiz.duration * 60
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const startTimeRef = useRef(Date.now());
    const [showConfirmSubmit, setShowConfirmSubmit] = useState(false);

    const handleAnswerSelect = (optionIndex) => {
        if (!quiz) return;
        const currentQuestion = quiz.questions[currentQuestionIndex];
        setAnswers((prev) => ({
            ...prev,
            [currentQuestion.id]: optionIndex,
        }));
    };

    const handlePreviousQuestion = () => {
        if (currentQuestionIndex > 0) {
            setCurrentQuestionIndex((prev) => prev - 1);
        }
    };

    const handleNextQuestion = () => {
        if (quiz && currentQuestionIndex < quiz.questions.length - 1) {
            setCurrentQuestionIndex((prev) => prev + 1);
        }
    };

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (submitting || showConfirmSubmit || !quiz) return;

            // Number keys 1-4 for selecting options
            if (e.key >= '1' && e.key <= '4') {
                handleAnswerSelect(parseInt(e.key) - 1);
            }
            
            // Arrow keys for navigation
            if (e.key === 'ArrowLeft') {
                handlePreviousQuestion();
            } else if (e.key === 'ArrowRight') {
                handleNextQuestion();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [quiz, currentQuestionIndex, submitting, showConfirmSubmit]);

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
                    const remaining = Math.max(0, (data.duration * 60) - elapsed);
                    setTimeLeft(Math.min(savedTime, remaining));
                    startTimeRef.current = startTime;
                } else {
                    const initialAnswers = {};
                    data.questions.forEach((q) => {
                        initialAnswers[q.id] = null;
                    });
                    setAnswers(initialAnswers);
                    setTimeLeft(data.duration * 60);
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

    const handleSubmitQuiz = async () => {
        const unansweredCount = quiz.questions.length - Object.values(answers).filter(a => a !== null).length;
        
        if (unansweredCount > 0 && !showConfirmSubmit) {
            setShowConfirmSubmit(true);
            return;
        }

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

    // Render question text with separated code blocks
    const renderQuestionWithCodeBlocks = (text) => {
        if (!text) return null;
        
        // Check for triple-backtick code blocks
        const codeBlockRegex = /```([\s\S]*?)```/g;
        if (!codeBlockRegex.test(text)) {
            return text;
        }

        const parts = [];
        let lastIndex = 0;
        const regex = /```([\s\S]*?)```/g;
        let match;

        while ((match = regex.exec(text)) !== null) {
            // Add text before code block
            if (match.index > lastIndex) {
                const beforeText = text.substring(lastIndex, match.index).trim();
                if (beforeText) {
                    parts.push(
                        <div key={`text-${lastIndex}`} style={{ marginBottom: '16px' }}>
                            {beforeText}
                        </div>
                    );
                }
            }

            // Add code block
            const codeContent = match[1].trim();
            parts.push(
                <pre key={`code-${match.index}`} style={{
                    background: '#0d1117',
                    border: '1px solid #30363d',
                    borderRadius: '6px',
                    padding: '16px',
                    color: '#c9d1d9',
                    fontFamily: '"Monaco", "Courier New", monospace',
                    fontSize: '13px',
                    overflowX: 'auto',
                    lineHeight: '1.6',
                    margin: '16px 0'
                }}>
                    {codeContent}
                </pre>
            );

            lastIndex = match.index + match[0].length;
        }

        // Add remaining text
        if (lastIndex < text.length) {
            const afterText = text.substring(lastIndex).trim();
            if (afterText) {
                parts.push(
                    <div key={`text-${lastIndex}`} style={{ marginTop: '16px' }}>
                        {afterText}
                    </div>
                );
            }
        }

        return parts;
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
                                <h3 className="question-text">{renderQuestionWithCodeBlocks(currentQuestion.question)}</h3>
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
                                            {String.fromCharCode(65 + index)}
                                        </span>
                                        <span className="option-text">{option}</span>
                                    </button>
                                ))}
                            </div>
                        </div>

                        {showConfirmSubmit && (
                            <div className="quiz-modal-overlay">
                                <div className="quiz-modal">
                                    <h3>Unfinished Quiz</h3>
                                    <p>
                                        You still have {quiz.questions.length - answeredCount} unanswered questions.
                                        Are you sure you want to submit?
                                    </p>
                                    <div className="modal-actions">
                                        <button 
                                            className="btn-modal-cancel" 
                                            onClick={() => setShowConfirmSubmit(false)}
                                            disabled={submitting}
                                        >
                                            Go Back
                                        </button>
                                        <button 
                                            className="btn-modal-submit" 
                                            onClick={handleSubmitQuiz}
                                            disabled={submitting}
                                        >
                                            {submitting ? 'Submitting...' : 'Yes, Submit Anyway'}
                                        </button>
                                    </div>
                                </div>
                            </div>
                        )}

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
