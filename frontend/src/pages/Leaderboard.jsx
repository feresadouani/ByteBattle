import { useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import './Leaderboard.css';

import { API_BASE_URL, DEFAULT_AVATAR_URL } from '../config/api';
const API = API_BASE_URL;

export default function Leaderboard() {
  const [users, setUsers] = useState([]);
  const [languages, setLanguages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter states
  const [selectedLanguage, setSelectedLanguage] = useState('');
  const [searchName, setSearchName] = useState('');

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        setError(null);

        // Fetch users and languages in parallel
        const [usersRes, langsRes] = await Promise.all([
          axios.get(`${API}/user/all`, { withCredentials: true }),
          axios.get(`${API}/languages`, { withCredentials: true }),
        ]);

        setUsers(Array.isArray(usersRes.data) ? usersRes.data : []);
        setLanguages(Array.isArray(langsRes.data) ? langsRes.data : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load leaderboard data');
        setUsers([]);
        setLanguages([]);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const getRankForUserLanguage = (user, languageId) => {
    if (!user.ranks || !Array.isArray(user.ranks)) {
      return null;
    }
    return user.ranks.find((r) => r.languageId === languageId) || null;
  };

  const getBestRank = (user) => {
    if (!user.ranks || !Array.isArray(user.ranks) || user.ranks.length === 0) {
      return null;
    }
    // Find rank with highest rank_order, tiebreak by rank_points
    return user.ranks.reduce((best, current) => {
      if (!best) return current;
      
      const bestOrder = Number(best.rank_order) || 0;
      const currentOrder = Number(current.rank_order) || 0;
      
      if (currentOrder > bestOrder) {
        return current;
      } else if (currentOrder === bestOrder) {
        const bestPoints = Number(best.rank_points) || 0;
        const currentPoints = Number(current.rank_points) || 0;
        return currentPoints > bestPoints ? current : best;
      }
      return best;
    });
  };

  const displayUserName = (user) => {
    const name = [user.firstname || '', user.lastname || '']
      .filter(Boolean)
      .join(' ')
      .trim();
    return name || user.email || 'Unknown';
  };

  // Get all unique rank names from users' ranks
  const getAllRankNames = useMemo(() => {
    const rankNames = new Set();
    users.forEach((user) => {
      if (user.ranks && Array.isArray(user.ranks)) {
        user.ranks.forEach((rank) => {
          rankNames.add(rank.rankName);
        });
      }
    });
    return Array.from(rankNames).sort();
  }, [users]);

  const displayedLanguages = useMemo(() => {
    if (selectedLanguage) {
      return languages.filter((language) => language._id === selectedLanguage);
    }
    return languages;
  }, [languages, selectedLanguage]);

  const leaderboardStats = useMemo(() => {
    const rankedUsers = users.filter((user) => Array.isArray(user.ranks) && user.ranks.length > 0).length;
    const languageUsage = new Map();

    users.forEach((user) => {
      if (!Array.isArray(user.ranks)) return;
      user.ranks.forEach((rank) => {
        if (!rank?.languageId) return;
        languageUsage.set(rank.languageId, (languageUsage.get(rank.languageId) || 0) + 1);
      });
    });

    let topLanguageId = null;
    let topLanguageCount = 0;
    languageUsage.forEach((count, languageId) => {
      if (count > topLanguageCount) {
        topLanguageCount = count;
        topLanguageId = languageId;
      }
    });

    const topLanguage = languages.find((language) => language._id === topLanguageId);

    return {
      totalUsers: users.length,
      rankedUsers,
      activeLanguages: languages.length,
      topLanguageName: topLanguage ? (topLanguage.displayName || topLanguage.name) : 'N/A',
    };
  }, [users, languages]);

  // Filter users based on selected filters
  const filteredUsers = useMemo(() => {
    let filtered = users.filter((user) => {
      // Language filter
      if (selectedLanguage) {
        const hasRankInLanguage = user.ranks && user.ranks.some((r) => r.languageId === selectedLanguage);
        if (!hasRankInLanguage) return false;
      }

      // Name search filter
      if (searchName.trim()) {
        const searchLower = searchName.toLowerCase().trim();
        const userName = displayUserName(user).toLowerCase();
        if (!userName.includes(searchLower)) return false;
      }

      return true;
    });

    // Sort by rank
    return filtered.sort((a, b) => {
      let rankA, rankB;

      if (selectedLanguage) {
        // Sort by the selected language's rank
        rankA = getRankForUserLanguage(a, selectedLanguage);
        rankB = getRankForUserLanguage(b, selectedLanguage);
      } else {
        // Sort by best rank across all languages
        rankA = getBestRank(a);
        rankB = getBestRank(b);
      }

      // If one user has no rank, unranked goes to bottom
      if (!rankA && !rankB) return 0;
      if (!rankA) return 1;
      if (!rankB) return -1;

      // Compare by rank_order (higher is better) - ensure numeric comparison
      const orderA = Number(rankA.rank_order) || 0;
      const orderB = Number(rankB.rank_order) || 0;

      if (orderA !== orderB) {
        return orderB - orderA; // Higher rank_order first
      }

      // Tiebreak by current_points (higher is better) - ensure numeric comparison
      const pointsA = Number(rankA.current_points) || 0;
      const pointsB = Number(rankB.current_points) || 0;

      return pointsB - pointsA; // Higher current points first
    });
  }, [users, selectedLanguage, searchName]);

  const getPodiumBadge = (index) => {
    if (index === 0) return { icon: 'fas fa-crown', label: 'Top 1', className: 'is-gold' };
    if (index === 1) return { icon: 'fas fa-medal', label: 'Top 2', className: 'is-silver' };
    if (index === 2) return { icon: 'fas fa-award', label: 'Top 3', className: 'is-bronze' };
    return null;
  };

  return (
    <div className="body_bg">
      <Header />

      <main className="leaderboard-page container">
        <section className="leaderboard-hero">
          <p className="leaderboard-kicker">Competitive Ranking</p>
          <h1>
            <i className="fas fa-trophy" aria-hidden="true" />
            Leaderboard
          </h1>
          <p className="leaderboard-subtitle">Track all users and compare their ranks across programming languages.</p>
        </section>

        <section className="leaderboard-stats" aria-label="Leaderboard Insights">
          <article className="leaderboard-stat-card is-cyan" style={{ animationDelay: '560ms' }}>
            <span className="leaderboard-stat-label">Players</span>
            <strong>{leaderboardStats.totalUsers}</strong>
            <small>Global competitors</small>
          </article>
          <article className="leaderboard-stat-card is-gold" style={{ animationDelay: '620ms' }}>
            <span className="leaderboard-stat-label">Ranked</span>
            <strong>{leaderboardStats.rankedUsers}</strong>
            <small>Have at least one rank</small>
          </article>
          <article className="leaderboard-stat-card is-indigo" style={{ animationDelay: '680ms' }}>
            <span className="leaderboard-stat-label">Languages</span>
            <strong>{leaderboardStats.activeLanguages}</strong>
            <small>Tracked categories</small>
          </article>
          <article className="leaderboard-stat-card is-pink" style={{ animationDelay: '740ms' }}>
            <span className="leaderboard-stat-label">Most Active</span>
            <strong>{leaderboardStats.topLanguageName}</strong>
            <small>Highest rank activity</small>
          </article>
        </section>

        <section className="leaderboard-filters" aria-label="Filters">
          <div className="leaderboard-filters-title">
            <i className="fas fa-filter" aria-hidden="true" />
            <span>Filters</span>
          </div>

          <div className="leaderboard-filter-grid">
            <div className="leaderboard-input-group">
              <label htmlFor="leaderboard-language">Programming Language</label>
              <select
                id="leaderboard-language"
                value={selectedLanguage}
                onChange={(e) => setSelectedLanguage(e.target.value)}
              >
                <option value="">All Languages</option>
                {languages.map((lang) => (
                  <option key={lang._id} value={lang._id}>
                    {lang.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="leaderboard-input-group">
              <label htmlFor="leaderboard-name">Search Name</label>
              <input
                id="leaderboard-name"
                type="text"
                placeholder="First or Last Name..."
                value={searchName}
                onChange={(e) => setSearchName(e.target.value)}
              />
            </div>

            {(selectedLanguage || searchName) && (
              <button
                type="button"
                className="leaderboard-clear-btn"
                onClick={() => {
                  setSelectedLanguage('');
                  setSearchName('');
                }}
              >
                <i className="fas fa-redo" aria-hidden="true" />
                Clear Filters
              </button>
            )}
          </div>
        </section>

        {error && (
          <div className="leaderboard-status leaderboard-status-error" role="alert">
            <div>
              <i className="fas fa-exclamation-circle" aria-hidden="true" />
                {error}
            </div>
            <button type="button" className="leaderboard-dismiss" onClick={() => setError(null)} aria-label="Dismiss error">
              <i className="fas fa-times" aria-hidden="true" />
            </button>
          </div>
        )}

        {loading ? (
          <div className="leaderboard-status">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
            <p>Loading leaderboard...</p>
          </div>
        ) : users.length === 0 ? (
          <div className="leaderboard-status">
            <p>No users found.</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="leaderboard-status">
            <p>No users match the selected filters.</p>
            <button
              type="button"
              className="leaderboard-clear-btn"
              onClick={() => {
                setSelectedLanguage('');
                setSearchName('');
              }}
            >
              <i className="fas fa-redo" aria-hidden="true" />
              Clear Filters
            </button>
          </div>
        ) : (
          <section className="leaderboard-table-shell">
            <div className="leaderboard-table-scroll">
              <table className="leaderboard-table">
                <thead>
                  <tr>
                    <th>Player Name</th>
                    {selectedLanguage ? (
                      // Show specific language column
                      displayedLanguages.map((lang) => (
                        <th key={lang._id}>{lang.displayName || lang.name}</th>
                      ))
                    ) : (
                      // Show only best rank column when All Languages is selected
                      <th>Best Rank</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user, index) => {
                    const podium = getPodiumBadge(index);
                    const bestRank = !selectedLanguage ? getBestRank(user) : null;
                    const bestRankLanguage = bestRank 
                      ? languages.find((lang) => lang._id === bestRank.languageId)
                      : null;

                    return (
                      <tr
                        key={user._id}
                        className={`leaderboard-row ${index < 3 ? 'is-top-row' : ''}`}
                        style={{ animationDelay: `${Math.min(index * 60, 480)}ms` }}
                      >
                        <td className="leaderboard-player-cell">
                          <div className="leaderboard-player-content">
                            <span className="leaderboard-position">#{index + 1}</span>
                            {podium && (
                              <span className={`leaderboard-podium ${podium.className}`} title={podium.label}>
                                <i className={podium.icon} aria-hidden="true" />
                              </span>
                            )}
                            <img
                              src={user?.profilePicture ? `${API}${user.profilePicture}` : DEFAULT_AVATAR_URL}
                              alt="Profile"
                              width={40}
                              height={40}
                              loading="lazy"
                              decoding="async"
                              className="leaderboard-avatar"
                              onError={(e) => {
                                if (e.target.src !== DEFAULT_AVATAR_URL) e.target.src = DEFAULT_AVATAR_URL;
                              }}
                            />
                            <span className="leaderboard-player-name">{displayUserName(user)}</span>
                          </div>
                        </td>
                        {selectedLanguage ? (
                          // Show specific language columns
                          displayedLanguages.map((lang) => {
                            const userRank = getRankForUserLanguage(user, lang._id);
                            return (
                              <td key={lang._id}>
                                {userRank ? (
                                  <span className="leaderboard-rank-pill">
                                    <span className="leaderboard-rank-name">{userRank.rankName}</span>
                                    <span className="leaderboard-rank-lp">
                                      {userRank.current_points || 0} LP
                                    </span>
                                  </span>
                                ) : (
                                  <span className="leaderboard-unranked">Unranked</span>
                                )}
                              </td>
                            );
                          })
                        ) : (
                          // Show best rank with language name
                          <td>
                            {bestRank ? (
                              <span className="leaderboard-rank-pill is-best">
                                <span className="leaderboard-rank-name">{bestRank.rankName}</span>
                                <span className="leaderboard-rank-lp">
                                  {bestRank.current_points || 0} LP
                                </span>
                                {bestRankLanguage && (
                                  <span className="leaderboard-language-tag">
                                    {bestRankLanguage.displayName || bestRankLanguage.name}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <span className="leaderboard-unranked">Unranked</span>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="leaderboard-footer-note">
              Showing {filteredUsers.length} of {users.length} player{users.length !== 1 ? 's' : ''}
            </div>
          </section>
        )}

        {getAllRankNames.length > 0 && (
          <section className="leaderboard-rank-legend" aria-label="Available rank names">
            <span>Available rank tiers:</span>
            <div>
              {getAllRankNames.map((rank) => (
                <span key={rank} className="leaderboard-tier-chip">
                  {rank}
                </span>
              ))}
            </div>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}
