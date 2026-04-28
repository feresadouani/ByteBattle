import { useState } from 'react';
import { FaChevronDown, FaChevronUp } from 'react-icons/fa';
import { API_BASE_URL, DEFAULT_AVATAR_URL } from '../../config/api';
import './HistoryCard.css';

export default function CompetitionHistoryCard({ competition, currentUserId }) {
    const [isExpanded, setIsExpanded] = useState(false);

    // Edge case: competition must be finished to be displayed
    if (competition.status !== 'FINISHED' || !competition.endedAt) {
        return null;
    }

    const formatDate = (dateString) => {
        if (!dateString) return 'N/A';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const formatDuration = (startedAt, endedAt) => {
        if (!startedAt || !endedAt) return 'N/A';
        const start = new Date(startedAt);
        const end = new Date(endedAt);
        const diffMs = end - start;
        const diffMins = Math.floor(diffMs / 60000);
        const diffSecs = Math.floor((diffMs % 60000) / 1000);
        return `${diffMins}m ${diffSecs}s`;
    };

    const truncateText = (text, maxLength = 100) => {
        if (!text) return '';
        if (text.length <= maxLength) return text;
        return text.substring(0, maxLength) + '...';
    };

    // Determine result - handle edge cases
    const getResultText = () => {
        if (!competition.winnerId) return 'Draw';
        if (competition.winnerId === currentUserId) return 'Win';
        return 'Loss';
    };

    const resultText = getResultText();

    // Get opponents from the competition data - handle edge cases
    const getOpponents = () => {
        // If opponents array exists from backend, use it
        if (competition.opponents && Array.isArray(competition.opponents) && competition.opponents.length > 0) {
            return competition.opponents;
        }
        
        // Fallback: extract from participants if needed
        if (competition.participants && Array.isArray(competition.participants)) {
            return competition.participants
                .filter(id => id !== currentUserId)
                .map(id => ({ userId: id, firstname: 'Unknown', lastname: '' }));
        }
        
        return [];
    };

    const opponents = getOpponents();
    const opponent = opponents[0]; // Get first opponent (most competitions are 1v1)

    const getOpponentDisplayName = (opp = opponent) => {
        if (!opp) return 'Unknown';
        const firstname = opp.firstname || '';
        const lastname = opp.lastname || '';
        const fullName = `${firstname} ${lastname}`.trim();
        return fullName || 'Unknown';
    };

    const getOpponentAvatar = (opp = opponent) => {
        if (!opp?.profilePicture) return DEFAULT_AVATAR_URL;
        return `${API_BASE_URL}${opp.profilePicture}`;
    };

    return (
        <div className="history-card competition-history-card">
            <div 
                className="history-card-header clickable" 
                onClick={() => setIsExpanded(!isExpanded)}
            >
                <div className="competition-header-left">
                    {opponent && (
                        <img 
                            src={getOpponentAvatar()} 
                            alt="Opponent" 
                            className="opponent-avatar"
                            onError={(e) => { e.target.src = DEFAULT_AVATAR_URL; }}
                        />
                    )}
                    <div className="competition-header-info">
                        <h3 className="competition-name">{competition.name || 'Unnamed Competition'}</h3>
                        <span className="opponent-name">vs {getOpponentDisplayName()}</span>
                    </div>
                </div>
                <div className="competition-header-right">
                    <div className={`result-badge ${resultText.toLowerCase().replace(' ', '-')}`}>
                        {resultText}
                    </div>
                    {isExpanded ? (
                        <FaChevronUp className="expand-icon" aria-hidden="true" />
                    ) : (
                        <FaChevronDown className="expand-icon" aria-hidden="true" />
                    )}
                </div>
            </div>
            
            {isExpanded && (
                <div className="history-card-body">
                    <div className="history-detail">
                        <span className="detail-icon">📝</span>
                        <span className="detail-label">Problem:</span>
                        <span className="detail-value problem-text">
                            {truncateText(competition.problemStatement, 150)}
                        </span>
                    </div>
                    
                    <div className="history-detail-row">
                        <div className="history-detail">
                            <span className="detail-icon">💻</span>
                            <span className="detail-label">Language:</span>
                            <span className="detail-value">{competition.language || 'N/A'}</span>
                        </div>
                        
                        <div className="history-detail">
                            <span className="detail-icon">📊</span>
                            <span className="detail-label">Difficulty:</span>
                            <span className="detail-value difficulty-badge">
                                {competition.difficulty || 'N/A'}
                            </span>
                        </div>
                    </div>
                    
                    <div className="history-detail-row">
                        <div className="history-detail">
                            <span className="detail-icon">📅</span>
                            <span className="detail-label">Date:</span>
                            <span className="detail-value">{formatDate(competition.endedAt || competition.createdAt)}</span>
                        </div>
                        
                        <div className="history-detail">
                            <span className="detail-icon">⏱️</span>
                            <span className="detail-label">Duration:</span>
                            <span className="detail-value">
                                {formatDuration(competition.startedAt, competition.endedAt)}
                            </span>
                        </div>
                    </div>

                    {competition.scores && competition.scores.length > 0 && (
                        <div className="history-detail scores-section">
                            <span className="detail-icon">🏆</span>
                            <span className="detail-label">Scores:</span>
                            <div className="scores-list">
                                {competition.scores.map((score) => {
                                    // Find opponent name for this score
                                    const scoreOpponent = opponents.find(o => o.userId === score.userId);
                                    const displayName = score.userId === currentUserId 
                                        ? 'You' 
                                        : getOpponentDisplayName(scoreOpponent);
                                    return (
                                        <span 
                                            key={score.userId} 
                                            className={`score-tag ${score.userId === currentUserId ? 'me' : ''}`}
                                        >
                                            {displayName}: {score.score}%
                                        </span>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
