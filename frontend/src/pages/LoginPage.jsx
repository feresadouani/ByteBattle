import { Link, useNavigate } from 'react-router-dom';
import { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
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

const API = API_BASE_URL;

export default function LoginPage() {
  const navigate = useNavigate();
  const { refetch } = useAuth();

  // ── Login state ──
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // ── 2FA login state ──
  const [twoFaRequired, setTwoFaRequired] = useState(false);
  const [twoFaUserId, setTwoFaUserId] = useState('');
  const [twoFaOtp, setTwoFaOtp] = useState(['', '', '', '', '', '']);
  const [twoFaError, setTwoFaError] = useState('');
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [loginEmail, setLoginEmail] = useState('');
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [backupCode, setBackupCode] = useState('');
  const twoFaRefs = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()];

  // ── Forgot password state ──
  // forgotStep: null | 'email' | 'otp' | 'newpass'
  const [forgotStep, setForgotStep] = useState(null);
  const [fpEmail, setFpEmail] = useState('');
  const [fpUserId, setFpUserId] = useState('');
  const [fpOtp, setFpOtp] = useState(['', '', '', '', '', '']);
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpConfirmPassword, setFpConfirmPassword] = useState('');
  const [fpError, setFpError] = useState('');
  const [fpSuccess, setFpSuccess] = useState('');
  const [fpLoading, setFpLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const otpRefs = [useRef(), useRef(), useRef(), useRef(), useRef(), useRef()];

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // ────────────────────────────────────────────────
  // Login handler
  // ────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    setTwoFaError('');
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const emailValue = e.target.email.value;
    setLoginEmail(emailValue);
    if (!emailRegex.test(emailValue)) {
      setError('Please enter a valid email address.');
      setLoading(false);
      return;
    }

    try {
      const { data } = await axios.post(
        `${API}/auth/login`,
        { email: emailValue, password: e.target.password.value },
        { withCredentials: true }
      );

      if (data?.requiresTwoFactor) {
        setTwoFaRequired(true);
        setTwoFaUserId(data.userId);
        setTwoFaOtp(['', '', '', '', '', '']);
        setTwoFaError('');
        setUseBackupCode(false);
        setBackupCode('');
        setTimeout(() => twoFaRefs[0]?.current?.focus(), 50);
        return;
      }

      await refetch();
      const { data: me } = await axios.get(`${API}/auth/me`, { withCredentials: true });
      if (me?.role === 'ADMIN') navigate('/dashboard');
      else navigate('/');
    } catch (err) {
      const msg = err.response?.data?.message || 'Incorrect email or password.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleDevLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await axios.post('http://localhost:3000/auth/dev-login', {}, { withCredentials: true });
      await refetch();
      const { data: me } = await axios.get('http://localhost:3000/auth/me', { withCredentials: true });
      if (me?.role === 'ADMIN') navigate('/dashboard');
      else navigate('/');
    } catch (err) {
      setError('Dev login failed. Is the backend running?');
    } finally {
      setLoading(false);
    }
  };

  const resetTwoFaState = () => {
    setTwoFaRequired(false);
    setTwoFaUserId('');
    setTwoFaOtp(['', '', '', '', '', '']);
    setTwoFaError('');
    setTwoFaLoading(false);
    setUseBackupCode(false);
    setBackupCode('');
  };

  const handleTwoFaOtpChange = (index, value) => {
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length > 1) {
      const chars = cleaned.split('');
      const newOtp = [...twoFaOtp];
      chars.forEach((ch, i) => { if (index + i < 6) newOtp[index + i] = ch; });
      setTwoFaOtp(newOtp);
      const next = Math.min(index + chars.length, 5);
      twoFaRefs[next]?.current?.focus();
    } else {
      const newOtp = [...twoFaOtp];
      newOtp[index] = cleaned;
      setTwoFaOtp(newOtp);
      if (cleaned && index < 5) twoFaRefs[index + 1]?.current?.focus();
    }
    setTwoFaError('');
  };

  const handleTwoFaOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (twoFaOtp[index]) {
        const newOtp = [...twoFaOtp]; newOtp[index] = ''; setTwoFaOtp(newOtp);
      } else if (index > 0) twoFaRefs[index - 1]?.current?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) twoFaRefs[index - 1]?.current?.focus();
    if (e.key === 'ArrowRight' && index < 5) twoFaRefs[index + 1]?.current?.focus();
  };

  const handleTwoFaPaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const newOtp = [...twoFaOtp];
    pasted.split('').forEach((ch, i) => { newOtp[i] = ch; });
    setTwoFaOtp(newOtp);
    twoFaRefs[Math.min(pasted.length, 5)]?.current?.focus();
  };

  const handleVerifyTwoFa = async (e) => {
    e.preventDefault();
    setTwoFaError('');
    const code = useBackupCode ? backupCode.trim() : twoFaOtp.join('');
    if (!code || (useBackupCode ? code.length < 6 : code.length < 6)) {
      setTwoFaError('Please enter the verification code.');
      return;
    }
    setTwoFaLoading(true);
    try {
      await axios.post(
        `${API}/auth/2fa/login/verify`,
        { userId: twoFaUserId, code },
        { withCredentials: true },
      );
      await refetch();
      const { data } = await axios.get(`${API}/auth/me`, { withCredentials: true });
      if (data?.role === 'ADMIN') navigate('/dashboard');
      else navigate('/');
    } catch (err) {
      setTwoFaError(err.response?.data?.message || 'Invalid or expired code.');
      if (useBackupCode) {
        setBackupCode('');
      } else {
        setTwoFaOtp(['', '', '', '', '', '']);
        setTimeout(() => twoFaRefs[0]?.current?.focus(), 50);
      }
    } finally {
      setTwoFaLoading(false);
    }
  };

  // ────────────────────────────────────────────────
  // Forgot password helpers
  // ────────────────────────────────────────────────
  const resetForgotState = () => {
    setFpEmail('');
    setFpUserId('');
    setFpOtp(['', '', '', '', '', '']);
    setFpNewPassword('');
    setFpConfirmPassword('');
    setFpError('');
    setFpSuccess('');
    setFpLoading(false);
    setResendCooldown(0);
    setForgotStep(null);
  };

  // Reset multi-step flows on hard refresh / bfcache restore
  useEffect(() => {
    const resetFlows = () => {
      resetTwoFaState();
      resetForgotState();
      setError('');
      setLoading(false);
    };

    resetFlows();

    const onPageShow = (event) => {
      if (event?.persisted) resetFlows();
    };

    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Step 1 – send OTP
  const handleFpSendCode = async (e) => {
    e.preventDefault();
    setFpError('');
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(fpEmail)) {
      setFpError('Please enter a valid email address.');
      return;
    }
    setFpLoading(true);
    try {
      const { data } = await axios.post(`${API}/auth/password-change/initiate`, {
        email: fpEmail,
      });
      setFpUserId(data.userId);
      setFpSuccess(`Verification code sent to ${fpEmail}`);
      setResendCooldown(60);
      setForgotStep('otp');
    } catch (err) {
      setFpError(err.response?.data?.message || 'Failed to send reset code.');
    } finally {
      setFpLoading(false);
    }
  };

  // OTP change / keydown / paste helpers (mirrors SignUpPage)
  const handleOtpChange = (index, value) => {
    const cleaned = value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length > 1) {
      const chars = cleaned.split('');
      const newOtp = [...fpOtp];
      chars.forEach((ch, i) => { if (index + i < 6) newOtp[index + i] = ch; });
      setFpOtp(newOtp);
      const next = Math.min(index + chars.length, 5);
      otpRefs[next]?.current?.focus();
    } else {
      const newOtp = [...fpOtp];
      newOtp[index] = cleaned;
      setFpOtp(newOtp);
      if (cleaned && index < 5) otpRefs[index + 1]?.current?.focus();
    }
    setFpError('');
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (fpOtp[index]) {
        const newOtp = [...fpOtp]; newOtp[index] = ''; setFpOtp(newOtp);
      } else if (index > 0) otpRefs[index - 1]?.current?.focus();
    }
    if (e.key === 'ArrowLeft' && index > 0) otpRefs[index - 1]?.current?.focus();
    if (e.key === 'ArrowRight' && index < 5) otpRefs[index + 1]?.current?.focus();
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const newOtp = [...fpOtp];
    pasted.split('').forEach((ch, i) => { newOtp[i] = ch; });
    setFpOtp(newOtp);
    otpRefs[Math.min(pasted.length, 5)]?.current?.focus();
  };

  // Step 2 – verify OTP
  const handleFpVerifyOtp = async (e) => {
    e.preventDefault();
    setFpError('');
    const code = fpOtp.join('');
    if (code.length < 6) { setFpError('Please enter the full 6-character code.'); return; }
    setFpLoading(true);
    try {
      await axios.post(`${API}/auth/password-change/verify-code`, {
        userId: fpUserId,
        email: fpEmail,
        verificationCode: code,
      });
      setFpSuccess('');
      setForgotStep('newpass');
    } catch (err) {
      setFpError(err.response?.data?.message || 'Invalid or expired code.');
    } finally {
      setFpLoading(false);
    }
  };

  // Resend OTP
  const handleFpResend = async () => {
    if (resendCooldown > 0) return;
    setFpError(''); setFpLoading(true);
    try {
      const { data } = await axios.post(`${API}/auth/password-change/initiate`, {
        email: fpEmail,
      });
      setFpUserId(data.userId);
      setFpOtp(['', '', '', '', '', '']);
      setResendCooldown(60);
      setFpSuccess('New code sent!');
      otpRefs[0]?.current?.focus();
    } catch (err) {
      setFpError(err.response?.data?.message || 'Error resending code.');
    } finally {
      setFpLoading(false);
    }
  };

  // Step 3 – set new password
  const handleFpSetPassword = async (e) => {
    e.preventDefault();
    setFpError('');
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{6,}$/;
    if (!passwordRegex.test(fpNewPassword)) {
      setFpError('Password must be at least 6 characters and include uppercase, lowercase, number, and special character.');
      return;
    }
    if (fpNewPassword !== fpConfirmPassword) {
      setFpError('Passwords do not match.');
      return;
    }
    setFpLoading(true);
    try {
      await axios.post(`${API}/auth/password-change/change-password`, {
        userId: fpUserId,
        email: fpEmail,
        newPassword: fpNewPassword,
      });
      setFpSuccess('Password reset successfully! You can now log in.');
      setTimeout(() => resetForgotState(), 2500);
    } catch (err) {
      setFpError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setFpLoading(false);
    }
  };

  // ────────────────────────────────────────────────
  // Render
  // ────────────────────────────────────────────────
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

            {/* ═══════════════════════════════════
                LOGIN FORM (default)
            ═══════════════════════════════════ */}
            {!forgotStep && !twoFaRequired && (
              <>
                <div className="game-auth-card-header">
                  <div className="game-auth-badge">
                    <span>⚡</span> Player Login
                  </div>
                  <h2 className="game-auth-card-title">Welcome Back</h2>
                  <p className="game-auth-card-subtitle">Sign in to resume your journey</p>
                </div>

                <form onSubmit={handleSubmit} autoComplete="on" noValidate aria-describedby={error ? "login-error" : undefined}>
                  {error && !error.toLowerCase().includes('email') && !error.toLowerCase().includes('password') && (
                    <div id="login-error" className="alert alert-danger py-2 mb-3" role="alert" aria-live="assertive" style={{ fontSize: '0.85rem' }}>
                      {error}
                    </div>
                  )}
                  <div className="game-auth-field">
                    <label className="game-auth-label" htmlFor="login-email">Email</label>
                    {error && error.toLowerCase().includes('email') && (
                      <span id="email-error" className="game-auth-error-text" role="alert">{error}</span>
                    )}
                    <div className="game-auth-input-wrap">
                      <span className="game-auth-input-icon" aria-hidden="true">✉️</span>
                      <input
                        type="email"
                        id="login-email"
                        name="email"
                        className="game-auth-input"
                        placeholder="your@email.com"
                        autoComplete="email"
                        required
                        aria-required="true"
                        aria-invalid={error && error.toLowerCase().includes('email') ? "true" : "false"}
                        aria-describedby={error && error.toLowerCase().includes('email') ? "email-error" : undefined}
                      />
                    </div>
                  </div>

                  <div className="game-auth-field">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label className="game-auth-label" htmlFor="login-password">Password</label>
                      <button
                        type="button"
                        id="forgot-password-link"
                        onClick={() => { setFpEmail(''); setFpError(''); setFpSuccess(''); setForgotStep('email'); }}
                        aria-label="Forgot your password? Click here to reset it"
                        style={{
                          background: 'none',
                          border: 'none',
                          cursor: 'pointer',
                          color: '#e84057',
                          fontSize: '0.78rem',
                          fontFamily: 'inherit',
                          padding: '0',
                          marginBottom: '4px',
                          textDecoration: 'underline',
                          textUnderlineOffset: '2px',
                        }}
                      >
                        Forgot password?
                      </button>
                    </div>
                    {error && (error.toLowerCase().includes('password') || (!error.toLowerCase().includes('email') && error.length > 0)) && (
                      <span id="password-error" className="game-auth-error-text" role="alert">{error}</span>
                    )}
                    <div className="game-auth-input-wrap">
                      <span className="game-auth-input-icon" aria-hidden="true">🔒</span>
                      <input
                        type="password"
                        id="login-password"
                        name="password"
                        className="game-auth-input"
                        placeholder="••••••••"
                        autoComplete="current-password"
                        required
                        aria-required="true"
                        aria-invalid={error && (error.toLowerCase().includes('password') || (!error.toLowerCase().includes('email') && error.length > 0)) ? "true" : "false"}
                        aria-describedby={error && (error.toLowerCase().includes('password') || (!error.toLowerCase().includes('email') && error.length > 0)) ? "password-error" : undefined}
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

                  <button
                    type="button"
                    onClick={handleDevLogin}
                    className="game-auth-submit"
                    style={{ marginTop: '10px', backgroundColor: '#4a5568' }}
                    id="dev-login-btn"
                  >
                    🚀 DEV LOGIN (AUTO-ADMIN)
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
              </>
            )}

            {/* ═══════════════════════════════════
                2FA LOGIN – ENTER OTP
            ═══════════════════════════════════ */}
            {!forgotStep && twoFaRequired && (
              <>
                <div className="game-otp-icon">🛡️</div>
                <div className="game-auth-card-header" style={{ textAlign: 'center' }}>
                  <div className="game-auth-badge" style={{ justifyContent: 'center' }}>
                    <span>🔐</span> Two-Factor Authentication
                  </div>
                  <h2 className="game-auth-card-title">Enter Your Code</h2>
                </div>

                <p className="game-otp-desc">
                  We sent a verification code to your email for<br />
                  <strong className="game-otp-email">{loginEmail || 'your account'}</strong>
                </p>

                {twoFaError && <div className="game-auth-alert game-auth-alert--error">⚠️ {twoFaError}</div>}

                <form onSubmit={handleVerifyTwoFa}>
                  {!useBackupCode ? (
                    <div className="game-otp-boxes">
                      {twoFaOtp.map((digit, i) => (
                        <input
                          key={i}
                          ref={twoFaRefs[i]}
                          type="text"
                          inputMode="text"
                          maxLength={6}
                          value={digit}
                          className={`game-otp-box${twoFaError ? ' game-otp-box--error' : ''}${digit ? ' game-otp-box--filled' : ''}`}
                          onChange={(e) => handleTwoFaOtpChange(i, e.target.value)}
                          onKeyDown={(e) => handleTwoFaOtpKeyDown(i, e)}
                          onPaste={handleTwoFaPaste}
                          autoFocus={i === 0}
                          autoComplete="off"
                        />
                      ))}
                    </div>
                  ) : (
                    <div style={{ marginTop: 10 }}>
                      <div className="game-auth-field">
                        <label className="game-auth-label" htmlFor="twofa-backup">Backup Code</label>
                        <div className="game-auth-input-wrap">
                          <span className="game-auth-input-icon">🧷</span>
                          <input
                            id="twofa-backup"
                            type="text"
                            className="game-auth-input"
                            placeholder="E.g. ABCD123"
                            value={backupCode}
                            maxLength={7}
                            onChange={(e) => setBackupCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 7))}
                            autoFocus
                            autoComplete="off"
                          />
                        </div>
                      </div>
                    </div>
                  )}
                  <p className="game-otp-expiry">⏱ This code expires in <strong>10 minutes</strong></p>

                  <div style={{ textAlign: 'center', marginBottom: 12 }}>
                    <button
                      type="button"
                      className="game-otp-back game-otp-back--toggle"
                      style={{ marginTop: 0 }}
                      onClick={() => { setUseBackupCode(v => !v); setTwoFaError(''); setBackupCode(''); setTwoFaOtp(['', '', '', '', '', '']); setTimeout(() => twoFaRefs[0]?.current?.focus(), 50); }}
                    >
                      {useBackupCode ? 'Use email code instead' : 'Use a backup code'}
                    </button>
                  </div>

                  <button
                    type="submit"
                    className="game-auth-submit"
                    disabled={twoFaLoading || (!useBackupCode && twoFaOtp.join('').length < 6) || (useBackupCode && backupCode.trim().length < 7)}
                  >
                    <span className="game-auth-submit-shine" />
                    {twoFaLoading ? (
                      <><span className="game-auth-spinner" /> Verifying...</>
                    ) : (
                      <>✅ VERIFY & LOGIN</>
                    )}
                  </button>
                </form>

                <div style={{ marginTop: '16px', textAlign: 'center' }}>
                  <button className="game-otp-back" onClick={resetTwoFaState}>
                    ← Back to login
                  </button>
                </div>
              </>
            )}

            {/* ═══════════════════════════════════
                STEP 1 – ENTER EMAIL
            ═══════════════════════════════════ */}
            {forgotStep === 'email' && (
              <>
                <div className="game-auth-card-header">
                  <div className="game-auth-badge"><span>🔓</span> Password Reset</div>
                  <h2 className="game-auth-card-title">Forgot Password?</h2>
                  <p className="game-auth-card-subtitle">Enter your email to receive a reset code</p>
                </div>

                {fpError && <div className="game-auth-alert game-auth-alert--error">⚠️ {fpError}</div>}

                <form onSubmit={handleFpSendCode} noValidate>
                  <div className="game-auth-field">
                    <label className="game-auth-label" htmlFor="fp-email">Email</label>
                    <div className="game-auth-input-wrap">
                      <span className="game-auth-input-icon">✉️</span>
                      <input
                        type="email"
                        id="fp-email"
                        className="game-auth-input"
                        placeholder="your@email.com"
                        value={fpEmail}
                        onChange={e => { setFpEmail(e.target.value); setFpError(''); }}
                        autoComplete="email"
                        autoFocus
                        required
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="game-auth-submit"
                    disabled={fpLoading}
                    id="fp-send-code-btn"
                  >
                    <span className="game-auth-submit-shine" />
                    {fpLoading ? (
                      <><span className="game-auth-spinner" /> Sending...</>
                    ) : (
                      <>📧 SEND RESET CODE</>
                    )}
                  </button>
                </form>

                <div style={{ marginTop: '16px', textAlign: 'center' }}>
                  <button
                    className="game-otp-back"
                    onClick={resetForgotState}
                    id="fp-back-to-login"
                  >
                    ← Back to login
                  </button>
                </div>
              </>
            )}

            {/* ═══════════════════════════════════
                STEP 2 – ENTER OTP
            ═══════════════════════════════════ */}
            {forgotStep === 'otp' && (
              <>
                <div className="game-otp-icon">✉️</div>
                <div className="game-auth-card-header" style={{ textAlign: 'center' }}>
                  <div className="game-auth-badge" style={{ justifyContent: 'center' }}>
                    <span>🔐</span> Email Verification
                  </div>
                  <h2 className="game-auth-card-title">Check Your Inbox</h2>
                </div>

                <p className="game-otp-desc">
                  Code sent to<br />
                  <strong className="game-otp-email">{fpEmail}</strong>
                </p>

                {fpSuccess && <div className="game-auth-alert game-auth-alert--success">✅ {fpSuccess}</div>}
                {fpError && <div className="game-auth-alert game-auth-alert--error" id="fp-otp-error">⚠️ {fpError}</div>}

                <form onSubmit={handleFpVerifyOtp}>
                  <div className="game-otp-boxes">
                    {fpOtp.map((digit, i) => (
                      <input
                        key={i}
                        id={`fp-otp-box-${i}`}
                        ref={otpRefs[i]}
                        type="text"
                        inputMode="text"
                        maxLength={6}
                        value={digit}
                        className={`game-otp-box${fpError ? ' game-otp-box--error' : ''}${digit ? ' game-otp-box--filled' : ''}`}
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
                    disabled={fpLoading || fpOtp.join('').length < 6}
                    id="fp-otp-verify-btn"
                  >
                    <span className="game-auth-submit-shine" />
                    {fpLoading ? (
                      <><span className="game-auth-spinner" /> Verifying...</>
                    ) : (
                      <>✅ VERIFY CODE</>
                    )}
                  </button>
                </form>

                <div className="game-otp-footer">
                  <p>Didn't receive the code?</p>
                  <button
                    className="game-otp-resend"
                    onClick={handleFpResend}
                    disabled={resendCooldown > 0 || fpLoading}
                    id="fp-otp-resend-btn"
                  >
                    {resendCooldown > 0 ? `🔄 Resend in ${resendCooldown}s` : '🔄 Resend code'}
                  </button>
                  <button
                    className="game-otp-back"
                    onClick={() => { setForgotStep('email'); setFpError(''); setFpSuccess(''); setFpOtp(['', '', '', '', '', '']); }}
                    id="fp-otp-back-btn"
                  >
                    ← Change email
                  </button>
                </div>
              </>
            )}

            {/* ═══════════════════════════════════
                STEP 3 – NEW PASSWORD
            ═══════════════════════════════════ */}
            {forgotStep === 'newpass' && (
              <>
                <div className="game-auth-card-header">
                  <div className="game-auth-badge"><span>🛡️</span> New Password</div>
                  <h2 className="game-auth-card-title">Set New Password</h2>
                  <p className="game-auth-card-subtitle">Choose a strong password for your account</p>
                </div>

                {fpSuccess && <div className="game-auth-alert game-auth-alert--success">✅ {fpSuccess}</div>}
                {fpError && <div className="game-auth-alert game-auth-alert--error">⚠️ {fpError}</div>}

                {!fpSuccess && (
                  <form onSubmit={handleFpSetPassword} noValidate>
                    <div className="game-auth-field">
                      <label className="game-auth-label" htmlFor="fp-new-password">New Password</label>
                      <div className="game-auth-input-wrap">
                        <span className="game-auth-input-icon">🔑</span>
                        <input
                          type="password"
                          id="fp-new-password"
                          className="game-auth-input"
                          placeholder="6+ chars, A-z, 0-9, @$!..."
                          value={fpNewPassword}
                          onChange={e => { setFpNewPassword(e.target.value); setFpError(''); }}
                          autoComplete="new-password"
                          autoFocus
                          required
                        />
                      </div>
                    </div>

                    <div className="game-auth-field">
                      <label className="game-auth-label" htmlFor="fp-confirm-password">Confirm Password</label>
                      <div className="game-auth-input-wrap">
                        <span className="game-auth-input-icon">🔐</span>
                        <input
                          type="password"
                          id="fp-confirm-password"
                          className="game-auth-input"
                          placeholder="Repeat new password"
                          value={fpConfirmPassword}
                          onChange={e => { setFpConfirmPassword(e.target.value); setFpError(''); }}
                          autoComplete="new-password"
                          required
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="game-auth-submit"
                      disabled={fpLoading}
                      id="fp-save-password-btn"
                    >
                      <span className="game-auth-submit-shine" />
                      {fpLoading ? (
                        <><span className="game-auth-spinner" /> Saving...</>
                      ) : (
                        <>🔒 SAVE NEW PASSWORD</>
                      )}
                    </button>
                  </form>
                )}

                {!fpSuccess && (
                  <div style={{ marginTop: '16px', textAlign: 'center' }}>
                    <button
                      className="game-otp-back"
                      onClick={resetForgotState}
                      id="fp-newpass-back-btn"
                    >
                      ← Back to login
                    </button>
                  </div>
                )}
              </>
            )}

          </div>
        </div>
      </div>
    </div>
  );
}
