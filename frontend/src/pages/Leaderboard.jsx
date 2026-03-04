import { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';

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

      // Tiebreak by rank_points (higher is better) - ensure numeric comparison
      const pointsA = Number(rankA.rank_points) || 0;
      const pointsB = Number(rankB.rank_points) || 0;

      return pointsB - pointsA; // Higher points first
    });
  }, [users, selectedLanguage, searchName]);

  return (
    <div className="body_bg">
      <Header />

      <div className="container py-5" style={{ marginTop: '0', marginBottom: '60px' }}>
        <div className="row mb-4">
          <div className="col-12">
            <br></br>
            <br></br>
            <br></br>
            <br></br>
            <br></br>
            <br></br>
            <center>
            <h2 className="text-white mb-2">
              <i className="fas fa-trophy" style={{ marginRight: '10px', color: '#FFD700' }} />
              Leaderboard
            </h2>
            
            <p className="text-muted">View all users and their ranks across different languages</p>
            </center>
          </div>
        </div>

        {/* Filter Section */}
        <div className="row mb-4" >
          <div className="col-12" >
            <div style={{
              backgroundColor: '#1a1a2e',
              padding: '20px',
              borderRadius: '8px',
              border: '1px solid #4a4a6e',
              
            }}>
                
              <h5 style={{ color: '#ffd700', marginTop: 0, marginBottom: '15px', textAlign: 'center' }}>
                <i className="fas fa-filter me-2" />
                Filters
              </h5>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '15px', flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <div style={{ flex: '0 1 auto', minWidth: '200px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: '#ccc' }}>
                    Programming Language:
                  </label>
                  <select
                    value={selectedLanguage}
                    onChange={(e) => setSelectedLanguage(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px',
                      backgroundColor: '#0f0f1e',
                      color: '#fff',
                      border: '1px solid #4a4a6e',
                      borderRadius: '4px',
                      cursor: 'pointer',
                      fontSize: '0.9rem',
                    }}
                  >
                    <option value="">All Languages</option>
                    {languages.map((lang) => (
                      <option key={lang._id} value={lang._id}>
                        {lang.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ flex: '0 1 auto', minWidth: '200px' }}>
                  <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: '#ccc' }}>
                    Search Name:
                  </label>
                  <input
                    type="text"
                    placeholder="First or Last Name..."
                    value={searchName}
                    onChange={(e) => setSearchName(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '8px',
                      backgroundColor: '#0f0f1e',
                      color: '#fff',
                      border: '1px solid #4a4a6e',
                      borderRadius: '4px',
                      fontSize: '0.9rem',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
                
                {(selectedLanguage || searchName) && (
                  <div style={{ flex: '0 1 auto', minWidth: '200px' }}>
                    <button
                      onClick={() => {
                        setSelectedLanguage('');
                        setSearchName('');
                      }}
                      style={{
                        width: '100%',
                        padding: '8px',
                        backgroundColor: '#dc3545',
                        color: '#fff',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        fontSize: '0.9rem',
                        fontWeight: '500',
                        transition: 'background-color 0.3s',
                      }}
                      onMouseEnter={(e) => (e.target.style.backgroundColor = '#c82333')}
                      onMouseLeave={(e) => (e.target.style.backgroundColor = '#dc3545')}
                    >
                      <i className="fas fa-redo me-2" />
                      Clear Filters
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {error && (
          <div className="row mb-3">
            <div className="col-12">
              <div className="alert alert-danger alert-dismissible fade show" role="alert" style={{ backgroundColor: '#721c24', borderColor: '#f5c6cb', color: '#f8d7da' }}>
                <i className="fas fa-exclamation-circle me-2" />
                {error}
                <button type="button" className="btn-close" onClick={() => setError(null)} style={{ filter: 'invert(1)' }} />
              </div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="row">
            <div className="col-12 text-center py-5">
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
              <p className="text-muted mt-3">Loading leaderboard...</p>
            </div>
          </div>
        ) : users.length === 0 ? (
          <div className="row">
            <div className="col-12 text-center py-5">
              <p className="text-muted">No users found</p>
            </div>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="row">
            <div className="col-12 text-center py-5">
              <p className="text-muted">No users match the selected filters.</p>
              <button
                onClick={() => {
                  setSelectedLanguage('');
                  setSearchName('');
                }}
                className="btn btn-sm"
                style={{
                  backgroundColor: '#4a4a6e',
                  color: '#fff',
                  border: 'none',
                  marginTop: '10px',
                }}
              >
                Clear Filters
              </button>
            </div>
          </div>
        ) : (
          <div className="row">
            <div className="col-12">
              <div style={{
                backgroundColor: '#1a1a2e',
                borderRadius: '8px',
                border: '1px solid #4a4a6e',
                overflow: 'hidden',
              }}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    color: '#ffffff',
                  }}>
                    <thead>
                      <tr style={{
                        backgroundColor: '#16213e',
                        borderBottom: '2px solid #4a4a6e',
                      }}>
                        <th style={{
                          padding: '16px',
                          textAlign: 'left',
                          fontWeight: '600',
                          color: '#ffd700',
                          fontSize: '14px',
                        }}>
                          Player Name
                        </th>
                        {(selectedLanguage ? languages.filter((l) => l._id === selectedLanguage) : languages).map((lang) => (
                          <th
                            key={lang._id}
                            style={{
                              padding: '16px',
                              textAlign: 'center',
                              fontWeight: '600',
                              color: '#ffd700',
                              fontSize: '14px',
                              minWidth: '120px',
                            }}
                          >
                            {lang.displayName || lang.name}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((user, index) => (
                        <tr
                          key={user._id}
                          style={{
                            backgroundColor: index % 2 === 0 ? '#1a1a2e' : '#151525',
                            borderBottom: '1px solid #4a4a6e',
                            transition: 'background-color 0.3s ease',
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.backgroundColor = index % 2 === 0 ? '#252541' : '#2a2540';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.backgroundColor = index % 2 === 0 ? '#1a1a2e' : '#151525';
                          }}
                        >
                          <td style={{
                            padding: '16px',
                            fontWeight: '500',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                          }}>
                            {index === 0 && <span style={{ color: '#FFD700', marginRight: '0px', fontSize: '16px' }}>👑</span>}
                            <img
                              src={user?.profilePicture ? `${API}${user.profilePicture}` : DEFAULT_AVATAR_URL}
                              alt="Profile"
                              width={40}
                              height={40}
                              loading="lazy"
                              decoding="async"
                              style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '50%',
                                objectFit: 'cover',
                                border: '2px solid #4a4a6e',
                              }}
                              onError={(e) => {
                                if (e.target.src !== DEFAULT_AVATAR_URL) e.target.src = DEFAULT_AVATAR_URL;
                              }}
                            />
                            <span>{displayUserName(user)}</span>
                          </td>
                          {(selectedLanguage ? languages.filter((l) => l._id === selectedLanguage) : languages).map((lang) => {
                            const userRank = getRankForUserLanguage(user, lang._id);
                            const userBestRank = !selectedLanguage ? getBestRank(user) : null;
                            const isBestRank = !selectedLanguage && userRank && userBestRank && 
                              Number(userRank.rank_order) === Number(userBestRank.rank_order) &&
                              Number(userRank.rank_points || 0) === Number(userBestRank.rank_points || 0);
                            
                            return (
                              <td
                                key={lang._id}
                                style={{
                                  padding: '16px',
                                  textAlign: 'center',
                                  color: userRank ? '#4CAF50' : '#888888',
                                  fontWeight: userRank ? '500' : '400',
                                }}
                              >
                                {userRank ? (
                                  <span style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    backgroundColor: isBestRank ? '#2a2a5e' : '#1a1a3e',
                                    padding: '6px 12px',
                                    borderRadius: '4px',
                                    border: isBestRank ? '2px solid #FFD700' : '1px solid #4a4a6e',
                                    boxShadow: isBestRank ? '0 0 10px rgba(255, 215, 0, 0.4)' : 'none',
                                    fontWeight: isBestRank ? 'bold' : '500',
                                  }}>
                                    <span>{userRank.rankName}</span>
                                    <span style={{
                                      color: '#FFD700',
                                      fontWeight: 'bold',
                                      fontSize: '13px',
                                    }}>
                                      {userRank.rank_points || 0} LP
                                    </span>
                                  </span>
                                ) : (
                                  <span style={{
                                    display: 'inline-block',
                                    backgroundColor: '#2a2a3a',
                                    padding: '6px 12px',
                                    borderRadius: '4px',
                                    color: '#999999',
                                  }}>
                                    Unranked
                                  </span>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div style={{
                  padding: '16px',
                  backgroundColor: '#16213e',
                  borderTop: '1px solid #4a4a6e',
                  textAlign: 'center',
                  color: '#aaaaaa',
                  fontSize: '14px',
                }}>
                  Showing {filteredUsers.length} of {users.length} player{users.length !== 1 ? 's' : ''}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <Footer />
    </div>
  );
}
