import { useState } from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';
import './HistoryCard.css';

export default function QuizHistoryCard({ result }) {
    const [isExpanded, setIsExpanded] = useState(false);
    const percentage = Math.round((result.score / result.totalQuestions) * 100);
    
    const formatTime = (seconds) => {
        const mins = Math.floor(seconds / 60);
        const secs = seconds % 60;
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    const formatDate = (dateString) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const getScoreColor = () => {
        if (percentage >= 80) return 'excellent';
        if (percentage >= 60) return 'good';
        return 'fair';
    };

    return (
        <div className="history-card quiz-history-card">
            <div 
                className="history-card-header clickable" 
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className={`score-badge ${getScoreColor()}`}>
                    <span className="score-value">{result.score}</span>
                    <span className="score-divider">/</span>
                    <span className="score-total">{result.totalQuestions}</span>
                </div>
                <div className={`percentage-badge ${getScoreColor()}`}>
                    {percentage}%
                </div>
                {isExpanded ? (
                    <FaChevronUp className="expand-icon" aria-hidden="true" />
                ) : (
                    <FaChevronDown className="expand-icon" aria-hidden="true" />
                )}
            </div>
            
            {isExpanded && (
                <div className="history-card-body">
                    <div className="history-detail">
                        <span className="detail-icon">⏱️</span>
                        <span className="detail-label">Time:</span>
                        <span className="detail-value">{formatTime(result.timeSpent)}</span>
                    </div>
                    
                    <div className="history-detail">
                        <span className="detail-icon">📅</span>
                        <span className="detail-label">Date:</span>
                        <span className="detail-value">{formatDate(result.createdAt)}</span>
                    </div>
                    
                    <div className="history-detail">
                        <span className="detail-icon">💻</span>
                        <span className="detail-label">Language:</span>
                        <span className="detail-value">{result.quiz?.language || 'N/A'}</span>
                    </div>
                </div>
            )}
        </div>
    );
}
