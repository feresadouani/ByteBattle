import { Link, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './AuthGame.css';
import logo from '../assets/img/logo.png';

// Floating code particles config
const PARTICLES = [
  { symbol: '</>', left: '8%', duration: '18s', delay: '0s', size: 14 },
  { symbol: '{}', left: '20%', duration: '22s', delay: '3s', size: 12 },
  { symbol: '=>', left: '35%', duration: '16s', delay: '7s', size: 16 },
  { symbol: '01', left: '50%', duration: '25s', delay: '1s', size: 11 },
  { symbol: '();', left: '62%', duration: '19s', delay: '5s', size: 13 },
  { symbol: '[]', left: '75%', duration: '21s', delay: '9s', size: 12 },
  { symbol: '&&', left: '88%', duration: '17s', delay: '2s', size: 14 },
  { symbol: '<!>', left: '15%', duration: '23s', delay: '11s', size: 11 },
  { symbol: '::', left: '45%', duration: '20s', delay: '6s', size: 13 },
  { symbol: '??', left: '92%', duration: '15s', delay: '4s', size: 12 },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const { refetch } = useAuth();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(e.target.email.value)) {
      setError('Please enter a valid email address.');
      setLoading(false);
      return;
    }

    try {
      await axios.post(
        'http://localhost:3000/auth/login',
        { email: e.target.email.value, password: e.target.password.value },
        { withCredentials: true }
      );
      await refetch();
      const { data } = await axios.get('http://localhost:3000/auth/me', { withCredentials: true });
      if (data?.role === 'ADMIN') navigate('/dashboard');
      else navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Incorrect email or password.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="game-auth-page">
      {/* Animated Background */}
      <div className="game-auth-bg">
        <div className="game-auth-orb game-auth-orb--red" />
        <div className="game-auth-orb game-auth-orb--purple" />
        <div className="game-auth-orb game-auth-orb--orange" />
        <div className="game-auth-particles">
          {PARTICLES.map((p, i) => (
            <span
              key={i}
              className="game-auth-particle"
              style={{
                left: p.left,
                animationDuration: p.duration,
                animationDelay: p.delay,
                fontSize: `${p.size}px`,
                bottom: '-20px',
              }}
            >
              {p.symbol}
            </span>
          ))}
        </div>
      </div>

      <div className="game-auth-wrapper">
        {/* ── Left Brand Panel ── */}
        <div className="game-auth-brand">
          <div className="game-auth-logo">
            <div className="game-auth-logo-icon">
              <img src={logo} alt="League of Code" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <div className="game-auth-logo-text">
              League <span>of</span> Code
            </div>
          </div>

          <h1 className="game-auth-tagline">
            Enter the<br /><em>Arena.</em><br />Prove your Skills.
          </h1>
          <p className="game-auth-tagline-sub">
            Compete against elite coders, climb the leaderboard, and conquer challenges in real-time battles.
          </p>

          <div className="game-auth-stats">

            <div className="game-auth-stat">
              <span className="game-auth-stat-value">340+</span>
              <span className="game-auth-stat-label">Challenges</span>
            </div>
            <div className="game-auth-stat">
              <span className="game-auth-stat-value">8</span>
              <span className="game-auth-stat-label">Languages</span>
            </div>
          </div>
        </div>

        <div className="game-auth-divider-line" />

        {/* ── Right Form Panel ── */}
        <div className="game-auth-panel">
          <div className="game-auth-card">
            <div className="game-auth-card-header">
              <div className="game-auth-badge">
                <span>⚡</span> Player Login
              </div>
              <h2 className="game-auth-card-title">Welcome Back</h2>
              <p className="game-auth-card-subtitle">Sign in to resume your journey</p>
            </div>



            <form onSubmit={handleSubmit} autoComplete="on" noValidate>
              <div className="game-auth-field">
                <label className="game-auth-label" htmlFor="login-email">Email</label>
                {error && error.toLowerCase().includes('email') && <span className="game-auth-error-text">{error}</span>}
                <div className="game-auth-input-wrap">
                  <span className="game-auth-input-icon">✉️</span>
                  <input
                    type="text"
                    id="login-email"
                    name="email"
                    className="game-auth-input"
                    placeholder="your@email.com"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="game-auth-field">
                <label className="game-auth-label" htmlFor="login-password">Password</label>
                {error && (error.toLowerCase().includes('password') || !error.toLowerCase().includes('email')) && (
                  <span className="game-auth-error-text">{error}</span>
                )}
                <div className="game-auth-input-wrap">
                  <span className="game-auth-input-icon">🔑</span>
                  <input
                    type="password"
                    id="login-password"
                    name="password"
                    className="game-auth-input"
                    placeholder="••••••••"
                    autoComplete="current-password"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="game-auth-submit"
                disabled={loading}
                id="login-submit-btn"
              >
                <span className="game-auth-submit-shine" />
                {loading ? (
                  <>
                    <span className="game-auth-spinner" />
                    Signing in...
                  </>
                ) : (
                  <>⚔️ ENTER THE ARENA</>
                )}
              </button>
            </form>

            <div className="game-auth-or">
              <div className="game-auth-or-line" />
              <span className="game-auth-or-text">new player?</span>
              <div className="game-auth-or-line" />
            </div>

            <p className="game-auth-footer">
              Don't have an account?{' '}
              <Link to="/signup" id="login-signup-link">Create one →</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
