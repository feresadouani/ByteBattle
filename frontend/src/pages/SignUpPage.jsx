import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
import { resolvePostLoginRedirect } from '../utils/postLoginRedirect';
import './AuthGame.css';
import logo from '../assets/img/logo-optimized.webp';

const PARTICLES = [
  { symbol: '</>', left: '5%', duration: '20s', delay: '0s', size: 13 },
  { symbol: '{}', left: '18%', duration: '24s', delay: '4s', size: 12 },
  { symbol: '=>', left: '32%', duration: '17s', delay: '8s', size: 15 },
  { symbol: '0x1F', left: '48%', duration: '26s', delay: '2s', size: 11 },
  { symbol: '();', left: '60%', duration: '18s', delay: '6s', size: 13 },
  { symbol: '[]', left: '73%', duration: '22s', delay: '10s', size: 12 },
  { symbol: '&&', left: '85%', duration: '19s', delay: '3s', size: 14 },
  { symbol: '!=', left: '12%', duration: '21s', delay: '12s', size: 11 },
  { symbol: '::', left: '42%', duration: '23s', delay: '7s', size: 13 },
  { symbol: '??', left: '95%', duration: '16s', delay: '5s', size: 12 },
];

const API = API_BASE_URL;

export default function SignUpPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { refetch } = useAuth();
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [loading, setLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [formData, setFormData] = useState({
    firstname: '', lastname: '', email: '', password: '', confirmPassword: '',
  });
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpRefs = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()];

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleChange = (e) => {
    setFormData(p => ({ ...p, [e.target.name]: e.target.value }));
    setError('');
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.firstname.trim()) {
      setError('First name is required.');
      return;
    }
    if (!formData.lastname.trim()) {
      setError('Last name is required.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{6,}$/;
    if (!passwordRegex.test(formData.password)) {
      setError('Password must be at least 6 characters and include uppercase, lowercase, number, and special character.');
      return;
    }
    setLoading(true);
    try {
      await axios.post(`${API}/auth/register/send-otp`, {
        email: formData.email,
        firstname: formData.firstname,
        lastname: formData.lastname,
        password: formData.password,
      });
      setStep('otp');
      setResendCooldown(60);
      setSuccess(`Verification code sent to ${formData.email}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Error sending verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length > 1) {
      const chars = cleaned.split('');
      const newOtp = [...otp];
      chars.forEach((ch, i) => { if (index + i < 6) newOtp[index + i] = ch; });
      setOtp(newOtp);
      const next = Math.min(index + chars.length, 5);
      otpRefs[next]?.current?.focus();
    } else {
      const newOtp = [...otp];
      newOtp[index] = cleaned;
      setOtp(newOtp);
      if (cleaned && index < 5) otpRefs[index + 1]?.current?.focus();
    }
    setError('');
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (otp[index]) {
        const newOtp = [...otp]; newOtp[index] = ''; setOtp(newOtp);
      } else if (index > 0) otpRefs[index - 1]?.current?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) otpRefs[index - 1]?.current?.focus();
    if (e.key === 'ArrowRight' && index < 5) otpRefs[index + 1]?.current?.focus();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const newOtp = [...otp];
    pasted.split('').forEach((ch, i) => { newOtp[i] = ch; });
    setOtp(newOtp);
    otpRefs[Math.min(pasted.length, 5)]?.current?.focus();
  };

  const handleOtpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const code = otp.join('');
    if (code.length < 6) { setError('Please enter the full 6-character code.'); return; }
    setLoading(true);
    try {
      await axios.post(
        `${API}/auth/register/verify-otp`,
        { email: formData.email, firstname: formData.firstname, lastname: formData.lastname, password: formData.password, otp: code },
        { withCredentials: true }
      );
      await refetch();
      const { data: me } = await axios.get(`${API}/auth/me`, { withCredentials: true });
      navigate(resolvePostLoginRedirect(me, location.state?.from), { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid or expired code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setError(''); setLoading(true);
    try {
      await axios.post(`${API}/auth/register/send-otp`, {
        email: formData.email, firstname: formData.firstname, lastname: formData.lastname, password: formData.password,
      });
      setOtp(['', '', '', '', '', '']);
      setResendCooldown(60);
      setSuccess('New code sent!');
      otpRefs[0]?.current?.focus();
    } catch (err) {
      setError(err.response?.data?.message || 'Error resending code.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="game-auth-page">
      {/* Background */}
      <div className="game-auth-bg">
        <div className="game-auth-orb game-auth-orb--red" style={{ top: 'auto', bottom: '-120px', left: 'auto', right: '-80px' }} />
        <div className="game-auth-orb game-auth-orb--purple" style={{ top: '-80px', left: '-60px', bottom: 'auto', right: 'auto' }} />
        <div className="game-auth-orb game-auth-orb--orange" style={{ top: '30%', left: '25%' }} />
        <div className="game-auth-particles">
          {PARTICLES.map((p, i) => (
            <span key={i} className="game-auth-particle" style={{ left: p.left, animationDuration: p.duration, animationDelay: p.delay, fontSize: `${p.size}px`, bottom: '-20px' }}>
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
            <div className="game-auth-logo-text">League <span>of</span> Code</div>
          </div>
          <h1 className="game-auth-tagline">
            Join the<br /><em>Battle.</em><br />Code to Victory.
          </h1>
          <p className="game-auth-tagline-sub">
            Create your warrior profile and start competing in real-time coding duels against players from around the world.
          </p>
          <div className="game-auth-stats">
            <div className="game-auth-stat">
              <span className="game-auth-stat-value">Free</span>
              <span className="game-auth-stat-label">To Join</span>
            </div>
            <div className="game-auth-stat">
              <span className="game-auth-stat-value">10+</span>
              <span className="game-auth-stat-label">Rank Tiers</span>
            </div>
            <div className="game-auth-stat">
              <span className="game-auth-stat-value">24/7</span>
              <span className="game-auth-stat-label">Active Matches</span>
            </div>
          </div>
        </div>

        <div className="game-auth-divider-line" />

        {/* ── Right Form Panel ── */}
        <div className="game-auth-panel">

          {/* STEP 1: Registration Form */}
          {step === 'form' && (
            <div className="game-auth-card">
              <div className="game-auth-card-header">
                <div className="game-auth-badge"><span>🎮</span> New Player</div>
                <h2 className="game-auth-card-title">Create Account</h2>
                <p className="game-auth-card-subtitle">Your coding journey starts here</p>
              </div>



              <form onSubmit={handleFormSubmit} autoComplete="on" noValidate aria-describedby={error ? "signup-error" : undefined}>
                {error && !error.toLowerCase().includes('name') && !error.toLowerCase().includes('email') && !error.toLowerCase().includes('password') && (
                  <div id="signup-error" className="alert alert-danger py-2 mb-3" role="alert" aria-live="assertive" style={{ fontSize: '0.85rem' }}>
                    {error}
                  </div>
                )}
                <div className="game-auth-row">
                  <div className="game-auth-field">
                    <label className="game-auth-label" htmlFor="signup-firstname">First Name</label>
                    {error && error.toLowerCase().includes('first name') && (
                      <span id="firstname-error" className="game-auth-error-text" role="alert">{error}</span>
                    )}
                    <div className="game-auth-input-wrap">
                      <span className="game-auth-input-icon" aria-hidden="true">👤</span>
                      <input
                        type="text" id="signup-firstname" name="firstname"
                        className="game-auth-input" placeholder="First name"
                        value={formData.firstname} onChange={handleChange}
                        autoComplete="given-name" required
                        aria-required="true"
                        aria-invalid={error && error.toLowerCase().includes('first name') ? "true" : "false"}
                        aria-describedby={error && error.toLowerCase().includes('first name') ? "firstname-error" : undefined}
                      />
                    </div>
                  </div>
                  <div className="game-auth-field">
                    <label className="game-auth-label" htmlFor="signup-lastname">Last Name</label>
                    {error && error.toLowerCase().includes('last name') && (
                      <span id="lastname-error" className="game-auth-error-text" role="alert">{error}</span>
                    )}
                    <div className="game-auth-input-wrap">
                      <span className="game-auth-input-icon" aria-hidden="true">👤</span>
                      <input
                        type="text" id="signup-lastname" name="lastname"
                        className="game-auth-input" placeholder="Last name"
                        value={formData.lastname} onChange={handleChange}
                        autoComplete="family-name" required
                        aria-required="true"
                        aria-invalid={error && error.toLowerCase().includes('last name') ? "true" : "false"}
                        aria-describedby={error && error.toLowerCase().includes('last name') ? "lastname-error" : undefined}
                      />
                    </div>
                  </div>
                </div>

                <div className="game-auth-field">
                  <label className="game-auth-label" htmlFor="signup-email">Email</label>
                  {error && error.toLowerCase().includes('email') && (
                    <span id="email-error" className="game-auth-error-text" role="alert">{error}</span>
                  )}
                  <div className="game-auth-input-wrap">
                    <span className="game-auth-input-icon" aria-hidden="true">✉️</span>
                    <input
                      type="email" id="signup-email" name="email"
                      className="game-auth-input" placeholder="warrior@email.com"
                      value={formData.email} onChange={handleChange}
                      autoComplete="email" required
                      aria-required="true"
                      aria-invalid={error && error.toLowerCase().includes('email') ? "true" : "false"}
                      aria-describedby={error && error.toLowerCase().includes('email') ? "email-error" : undefined}
                    />
                  </div>
                </div>

                <div className="game-auth-field">
                  <label className="game-auth-label" htmlFor="signup-password">Password</label>
                  {error && error.toLowerCase().includes('password') && !error.toLowerCase().includes('match') && (
                    <span id="password-error" className="game-auth-error-text" role="alert">{error}</span>
                  )}
                  <div className="game-auth-input-wrap">
                    <span className="game-auth-input-icon" aria-hidden="true">🔒</span>
                    <input
                      type="password" id="signup-password" name="password"
                      className="game-auth-input" placeholder="Create secret key"
                      value={formData.password} onChange={handleChange}
                      autoComplete="new-password" required
                      aria-required="true"
                      aria-invalid={error && error.toLowerCase().includes('password') && !error.toLowerCase().includes('match') ? "true" : "false"}
                      aria-describedby={error && error.toLowerCase().includes('password') && !error.toLowerCase().includes('match') ? "password-error" : undefined}
                    />
                  </div>
                </div>

                <div className="game-auth-field">
                  <label className="game-auth-label" htmlFor="signup-confirm">Confirm Password</label>
                  {error && error.toLowerCase().includes('match') && (
                    <span id="confirm-error" className="game-auth-error-text" role="alert">{error}</span>
                  )}
                  <div className="game-auth-input-wrap">
                    <span className="game-auth-input-icon" aria-hidden="true">🛡️</span>
                    <input
                      type="password" id="signup-confirm" name="confirmPassword"
                      className="game-auth-input" placeholder="Repeat secret key"
                      value={formData.confirmPassword} onChange={handleChange}
                      autoComplete="new-password" required
                      aria-required="true"
                      aria-invalid={error && error.toLowerCase().includes('match') ? "true" : "false"}
                      aria-describedby={error && error.toLowerCase().includes('match') ? "confirm-error" : undefined}
                    />
                  </div>
                </div>

                <button type="submit" className="game-auth-submit" disabled={loading} id="signup-submit-btn">
                  <span className="game-auth-submit-shine" />
                  {loading ? (
                    <><span className="game-auth-spinner" /> Sending code...</>
                  ) : (
                    <>🎮 CREATE MY ACCOUNT</>
                  )}
                </button>
              </form>

              <div className="game-auth-or">
                <div className="game-auth-or-line" />
                <span className="game-auth-or-text">already a player?</span>
                <div className="game-auth-or-line" />
              </div>
              <p className="game-auth-footer">
                Already have an account?{' '}
                <Link
                  to="/login"
                  id="signup-login-link"
                  state={location.state?.from ? { from: location.state.from } : undefined}
                >
                  Sign in →
                </Link>
              </p>
            </div>
          )}

          {/* STEP 2: OTP Verification */}
          {step === 'otp' && (
            <div className="game-auth-card">
              <div className="game-otp-icon">✉️</div>
              <div className="game-auth-card-header" style={{ textAlign: 'center' }}>
                <div className="game-auth-badge" style={{ justifyContent: 'center' }}><span>🔐</span> Email Verification</div>
                <h2 className="game-auth-card-title">Got Your Code?</h2>
              </div>

              <p className="game-otp-desc">
                Code sent to<br />
                <strong className="game-otp-email">{formData.email}</strong>
              </p>

              {success && <div className="game-auth-alert game-auth-alert--success">✅ {success}</div>}
              {error && <div className="game-auth-alert game-auth-alert--error" id="otp-error-msg">⚠️ {error}</div>}

              <form onSubmit={handleOtpSubmit}>
                <div className="game-otp-boxes">
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      id={`otp-box-${i}`}
                      ref={otpRefs[i]}
                      type="text"
                      inputMode="text"
                      maxLength={6}
                      value={digit}
                      className={`game-otp-box${error ? ' game-otp-box--error' : ''}${digit ? ' game-otp-box--filled' : ''}`}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      onPaste={handlePaste}
                      autoFocus={i === 0}
                      autoComplete="off"
                    />
                  ))}
                </div>
                <p className="game-otp-expiry">⏱ This code expires in <strong>10 minutes</strong></p>

                <button
                  type="submit"
                  className="game-auth-submit"
                  disabled={loading || otp.join('').length < 6}
                  id="otp-verify-btn"
                >
                  <span className="game-auth-submit-shine" />
                  {loading ? (
                    <><span className="game-auth-spinner" /> Verifying...</>
                  ) : (
                    <>✅ CONFIRM & PLAY</>
                  )}
                </button>
              </form>

              <div className="game-otp-footer">
                <p>Didn't receive the code?</p>
                <button
                  className="game-otp-resend"
                  onClick={handleResend}
                  disabled={resendCooldown > 0 || loading}
                  id="otp-resend-btn"
                >
                  {resendCooldown > 0 ? `🔄 Resend in ${resendCooldown}s` : '🔄 Resend code'}
                </button>
                <button
                  className="game-otp-back"
                  onClick={() => { setStep('form'); setError(''); setSuccess(''); setOtp(['', '', '', '', '', '']); }}
                  id="otp-back-btn"
                >
                  ← Change email
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
