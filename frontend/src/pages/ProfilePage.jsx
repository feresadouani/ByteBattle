import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Profile.css';

import { API_BASE_URL, DEFAULT_AVATAR_URL } from '../config/api';
const API = API_BASE_URL;

/* ─── Floating code particles (same as AuthGame) ─────────────────── */
const PARTICLES = [
  'function solve()', 'const x = 42;', '=> {}', 'while(true)',
  'import React', 'git commit', 'O(log n)', 'npm run dev',
  'console.log()', '{ }', '// TODO', 'return null;',
  'async/await', 'useEffect()', 'useState()', 'class Hero {',
  'rank.update()', 'xp += 100;', 'level++', '01001100',
];

function Particles() {
  return (
    <>
      {PARTICLES.map((text, i) => {
        const left = (i * 4.7 + 3) % 100;
        const delay = (i * 1.3) % 12;
        const duration = 14 + (i % 8) * 2;
        return (
          <span
            key={i}
            className="profile-particle"
            style={{ left: `${left}%`, animationDelay: `${delay}s`, animationDuration: `${duration}s` }}
          >
            {text}
          </span>
        );
      })}
    </>
  );
}

export default function ProfilePage() {
  const { user, loading: authLoading, refetch } = useAuth();
  const navigate = useNavigate();

  const [profileForm, setProfileForm] = useState({ firstname: '', lastname: '', email: '', profilePicture: '' });
  const [passwordForm, setPasswordForm] = useState({ email: '', verificationCode: '', newPassword: '', confirmPassword: '' });
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordStep, setPasswordStep] = useState(1);
  const [profileError, setProfileError] = useState(null);
  const [profileSuccess, setProfileSuccess] = useState(null);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSuccess, setPasswordSuccess] = useState(null);
  const [verificationCountdown, setVerificationCountdown] = useState(0);

  const displayName = `${user?.firstname || ''} ${user?.lastname || ''}`.trim() || 'Player';
  const mainRank = Array.isArray(user?.ranks) && user.ranks.length > 0 ? user.ranks[0] : null;
  const level = user?.level || 1;
  const xp = user?.xp ?? 0;
  const xpToNextLevel = level * 1000;
  const currentLevelXp = xpToNextLevel ? xp % xpToNextLevel : 0;
  const levelProgress = xpToNextLevel ? Math.min(100, Math.round((currentLevelXp / xpToNextLevel) * 100)) : 0;

  useEffect(() => {
    if (!authLoading && !user) navigate('/login', { replace: true });
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        firstname: user.firstname || '',
        lastname: user.lastname || '',
        email: user.email || '',
        profilePicture: user.profilePicture || '',
      });
      setImagePreview(user.profilePicture ? `${API}${user.profilePicture}` : DEFAULT_AVATAR_URL);
      setPasswordForm(prev => ({ ...prev, email: user.email || '' }));
    }
  }, [user]);

  /* ── Countdown timer ─────────────────────────────────────────── */
  useEffect(() => {
    if (verificationCountdown > 0) {
      const t = setTimeout(() => setVerificationCountdown(v => v - 1), 1000);
      return () => clearTimeout(t);
    }
  }, [verificationCountdown]);

  /* ── Image handlers ──────────────────────────────────────────── */
  const processFile = (file) => {
    if (!file.type.startsWith('image/')) { setProfileError('Please select a valid image file.'); return; }
    if (file.size > 5 * 1024 * 1024) { setProfileError('Image must not exceed 5 MB.'); return; }
    setSelectedImage(file);
    setProfileError(null);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleImageChange = (e) => { const f = e.target.files?.[0]; if (f) processFile(f); };

  const handleDrag = (e) => {
    e.preventDefault(); e.stopPropagation();
    setDragActive(e.type === 'dragenter' || e.type === 'dragover');
  };

  const handleDrop = (e) => {
    e.preventDefault(); e.stopPropagation();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0]; if (f) processFile(f);
  };

  /* ── Profile submit ──────────────────────────────────────────── */
  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!user?._id) return;
    setProfileLoading(true); setProfileError(null); setProfileSuccess(null);
    try {
      const fd = new FormData();
      fd.append('firstname', profileForm.firstname.trim());
      fd.append('lastname', profileForm.lastname.trim());
      fd.append('email', profileForm.email.trim());
      if (selectedImage) fd.append('profilePicture', selectedImage);
      const res = await axios.patch(`${API}/user/update/${user._id}`, fd, {
        withCredentials: true, headers: { 'Content-Type': 'multipart/form-data' },
      });
      if (res.data?.user?.profilePicture) setProfileForm(f => ({ ...f, profilePicture: res.data.user.profilePicture }));
      setSelectedImage(null);
      await refetch();
      setProfileSuccess('Profile updated successfully!');
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Error updating profile.');
      setImagePreview(user.profilePicture ? `${API}${user.profilePicture}` : DEFAULT_AVATAR_URL);
    } finally { setProfileLoading(false); }
  };

  /* ── Password steps ──────────────────────────────────────────── */
  const handleRequestCode = async (e) => {
    e.preventDefault();
    setPasswordLoading(true); setPasswordError(null); setPasswordSuccess(null);
    try {
      await axios.post(`${API}/auth/password-change/initiate`, { email: passwordForm.email }, { withCredentials: true });
      setPasswordSuccess('Verification code sent to your email.');
      setPasswordStep(2);
      setVerificationCountdown(300);
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Error sending verification code.');
    } finally { setPasswordLoading(false); }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordStep === 2) {
      if (!passwordForm.verificationCode) { setPasswordError('Please enter the verification code.'); return; }
      setPasswordLoading(true); setPasswordError(null); setPasswordSuccess(null);
      try {
        await axios.post(`${API}/auth/password-change/verify-code`, {
          userId: user._id, email: passwordForm.email, verificationCode: passwordForm.verificationCode,
        }, { withCredentials: true });
        setPasswordSuccess('Code verified! Enter your new password.');
        setPasswordStep(3); setPasswordError(null);
      } catch (err) {
        setPasswordError(err.response?.data?.message || 'Invalid or expired verification code.');
      } finally { setPasswordLoading(false); }
      return;
    }
    if (passwordStep === 3) {
      if (passwordForm.newPassword !== passwordForm.confirmPassword) { setPasswordError('Passwords do not match.'); return; }
      if (passwordForm.newPassword.length < 6) { setPasswordError('Password must be at least 6 characters.'); return; }
      setPasswordLoading(true); setPasswordError(null); setPasswordSuccess(null);
      try {
        await axios.post(`${API}/auth/password-change/change-password`, {
          userId: user._id, email: passwordForm.email, newPassword: passwordForm.newPassword,
        }, { withCredentials: true });
        setPasswordForm({ email: '', verificationCode: '', newPassword: '', confirmPassword: '' });
        setPasswordStep(1);
        setPasswordSuccess('Password changed successfully! 🎉');
        setTimeout(() => setPasswordSuccess(null), 5000);
      } catch (err) {
        setPasswordError(err.response?.data?.message || 'Error changing password.');
      } finally { setPasswordLoading(false); }
    }
  };

  const resetPasswordForm = (toStep) => {
    setPasswordStep(toStep);
    setPasswordError(null); setPasswordSuccess(null);
    if (toStep === 1) setPasswordForm(prev => ({ ...prev, verificationCode: '', newPassword: '', confirmPassword: '' }));
    if (toStep === 2) setPasswordForm(prev => ({ ...prev, newPassword: '', confirmPassword: '' }));
  };

  /* ── Loading screen ──────────────────────────────────────────── */
  if (authLoading || !user) {
    return (
      <div className="profile-loading">
        <div className="profile-loading-spinner" />
        <span className="profile-loading-text">Loading Player Data…</span>
      </div>
    );
  }

  /* ────────────────────────────────────────────────────────────── */
  return (
    <div className="profile-page">
      {/* Background */}
      <div className="profile-bg" />
      <div className="profile-orb profile-orb--red" />
      <div className="profile-orb profile-orb--purple" />
      <Particles />

      {/* Content */}
      <div className="profile-content">
        {/* Page heading */}
        <h1 className="profile-page-title">Player <em>Profile</em></h1>
        <p className="profile-page-sub">Manage your identity and level up your coding journey.</p>

        {/* ── Hero banner ─────────────────────────────────────────── */}
        <div className="profile-hero">
          {/* Avatar */}
          <div className="profile-avatar-wrap">
            <img
              className="profile-avatar-img"
              src={imagePreview}
              alt="Profile"
              onError={(e) => { if (e.target.src !== DEFAULT_AVATAR_URL) e.target.src = DEFAULT_AVATAR_URL; }}
            />
            <span className="profile-level-pill">Lv. {level}</span>
          </div>

          {/* Info */}
          <div className="profile-hero-info">
            <div className="profile-hero-name-row">
              <h2 className="profile-hero-name">{displayName}</h2>
              <span className="profile-role-badge">
                {user?.role === 'ADMIN' ? '👑 Game Master' : '⚔️ Challenger'}
              </span>
            </div>

            {mainRank ? (
              <div className="profile-rank-pill">
                ★ {mainRank.rankName}
                <span className="profile-rank-lang">· {mainRank.languageName}</span>
              </div>
            ) : (
              <div className="profile-rank-pill">🔒 No rank yet · Play to unlock</div>
            )}

            <div className="profile-xp-header">
              <span>XP Progress</span>
              <span>{currentLevelXp} / {xpToNextLevel} XP</span>
            </div>
            <div className="profile-xp-track">
              <div className="profile-xp-fill" style={{ width: `${levelProgress}%` }} />
            </div>
          </div>

          {/* Quick stats */}
          <div className="profile-hero-stats">
            <div className="profile-stat-box">
              <span className="profile-stat-val">{xp}</span>
              <span className="profile-stat-lbl">Total XP</span>
            </div>
            <div className="profile-stat-box">
              <span className="profile-stat-val">#{level}</span>
              <span className="profile-stat-lbl">Level</span>
            </div>
            <div className="profile-stat-box">
              <span className="profile-stat-val">{Array.isArray(user?.ranks) ? user.ranks.length : 0}</span>
              <span className="profile-stat-lbl">Ranks</span>
            </div>
          </div>
        </div>

        {/* ── Rank badges ─────────────────────────────────────────── */}
        {Array.isArray(user?.ranks) && user.ranks.length > 0 && (
          <div className="profile-badges-row">
            {user.ranks.map((rank) => (
              <div key={`${rank.languageId}-${rank.rankId}`} className="profile-badge-card">
                <span className="profile-badge-icon">★</span>
                <div>
                  <span className="profile-badge-title">{rank.rankName}</span>
                  <span className="profile-badge-lang">{rank.languageName}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Personal Information card ────────────────────────────── */}
        <div className="profile-card">
          <div className="profile-card-header">
            <div className="profile-card-icon">🧑</div>
            <h3 className="profile-card-title">Personal Information</h3>
          </div>

          {/* Avatar preview */}
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
            <img
              src={imagePreview}
              alt="Profile"
              style={{
                width: 90, height: 90, borderRadius: '50%', objectFit: 'cover',
                border: '3px solid rgba(230,0,38,0.4)',
                boxShadow: '0 0 24px rgba(230,0,38,0.2)',
              }}
              onError={(e) => { if (e.target.src !== DEFAULT_AVATAR_URL) e.target.src = DEFAULT_AVATAR_URL; }}
            />
          </div>

          <form onSubmit={handleProfileSubmit}>
            {profileError && (
              <div className="profile-alert profile-alert--error">
                ⚠️ {profileError}
              </div>
            )}
            {profileSuccess && (
              <div className="profile-alert profile-alert--success">
                ✅ {profileSuccess}
              </div>
            )}

            {/* Name row */}
            <div className="profile-row-2">
              <div className="profile-field">
                <label className="profile-label" htmlFor="profile-firstname">First Name</label>
                <div className="profile-input-wrap">
                  <span className="profile-input-icon">👤</span>
                  <input
                    id="profile-firstname"
                    type="text"
                    className="profile-input"
                    placeholder="First name"
                    value={profileForm.firstname}
                    onChange={(e) => setProfileForm(f => ({ ...f, firstname: e.target.value }))}
                    required
                  />
                </div>
              </div>
              <div className="profile-field">
                <label className="profile-label" htmlFor="profile-lastname">Last Name</label>
                <div className="profile-input-wrap">
                  <span className="profile-input-icon">👤</span>
                  <input
                    id="profile-lastname"
                    type="text"
                    className="profile-input"
                    placeholder="Last name"
                    value={profileForm.lastname}
                    onChange={(e) => setProfileForm(f => ({ ...f, lastname: e.target.value }))}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Email */}
            <div className="profile-field">
              <label className="profile-label" htmlFor="profile-email">Email</label>
              <div className="profile-input-wrap">
                <span className="profile-input-icon">✉️</span>
                <input
                  id="profile-email"
                  type="email"
                  className="profile-input"
                  placeholder="your@email.com"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm(f => ({ ...f, email: e.target.value }))}
                  required
                />
              </div>
            </div>

            {/* Upload zone */}
            <div className="profile-field">
              <label className="profile-label">Profile Picture</label>
              <div
                className={`profile-upload-zone${dragActive ? ' profile-upload-zone--active' : ''}`}
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
              >
                <span className="profile-upload-icon">☁️</span>
                <p className="profile-upload-title">Drag & Drop your image here</p>
                <p className="profile-upload-text">JPG, PNG, GIF supported</p>
                <label htmlFor="profile-picture" className="profile-upload-btn">Browse Files</label>
                <p className="profile-upload-hint">Maximum size: 5 MB</p>
                <input
                  type="file"
                  id="profile-picture"
                  accept="image/*"
                  onChange={handleImageChange}
                  style={{ display: 'none' }}
                />
              </div>
            </div>

            <button type="submit" className="profile-submit" disabled={profileLoading}>
              {profileLoading ? (
                <><span className="profile-spinner" /> Saving…</>
              ) : (
                <><span className="profile-submit-shine" /> 💾 Save Profile</>
              )}
            </button>
          </form>
        </div>

        {/* ── Change Password card ─────────────────────────────────── */}
        <div className="profile-card">
          <div className="profile-card-header">
            <div className="profile-card-icon">🔐</div>
            <h3 className="profile-card-title">Change Password</h3>
          </div>

          {/* Step indicator */}
          <div className="profile-steps">
            {[1, 2, 3].map((s, idx) => (
              <>
                <div
                  key={s}
                  className={`profile-step-dot ${passwordStep === s ? 'active' : passwordStep > s ? 'done' : ''}`}
                >
                  {passwordStep > s ? '✓' : s}
                </div>
                {idx < 2 && <div className="profile-step-line" />}
              </>
            ))}
          </div>

          <form onSubmit={handlePasswordSubmit}>
            {passwordError && (
              <div className="profile-alert profile-alert--error">⚠️ {passwordError}</div>
            )}
            {passwordSuccess && (
              <div className="profile-alert profile-alert--success">✅ {passwordSuccess}</div>
            )}

            {/* Step 1: Email */}
            {passwordStep === 1 && (
              <>
                <div className="profile-field">
                  <label className="profile-label" htmlFor="pw-email">Email Address</label>
                  <div className="profile-input-wrap">
                    <span className="profile-input-icon">✉️</span>
                    <input
                      id="pw-email"
                      type="email"
                      className="profile-input"
                      placeholder="Your account email"
                      value={passwordForm.email}
                      onChange={(e) => setPasswordForm(f => ({ ...f, email: e.target.value }))}
                      required
                    />
                  </div>
                  <p className="profile-hint">A verification code will be sent to this address.</p>
                </div>
                <button
                  type="button"
                  className="profile-submit"
                  disabled={passwordLoading}
                  onClick={handleRequestCode}
                >
                  {passwordLoading ? (
                    <><span className="profile-spinner" /> Sending…</>
                  ) : (
                    <><span className="profile-submit-shine" /> 📨 Send Verification Code</>
                  )}
                </button>
              </>
            )}

            {/* Step 2: Verification code */}
            {passwordStep === 2 && (
              <>
                <div className="profile-field">
                  <label className="profile-label" htmlFor="pw-code">Verification Code</label>
                  <div className="profile-input-wrap">
                    <span className="profile-input-icon">🔑</span>
                    <input
                      id="pw-code"
                      type="text"
                      className="profile-input"
                      placeholder="E.g. ABC123"
                      value={passwordForm.verificationCode}
                      onChange={(e) => setPasswordForm(f => ({ ...f, verificationCode: e.target.value.toUpperCase() }))}
                      required
                    />
                  </div>
                  <p className="profile-hint">Check your inbox. The code expires in 10 minutes.</p>
                </div>
                {verificationCountdown > 0 && (
                  <div className="profile-countdown">
                    Code expires in: <strong>{Math.floor(verificationCountdown / 60)}:{String(verificationCountdown % 60).padStart(2, '0')}</strong>
                  </div>
                )}
                <button type="submit" className="profile-submit" disabled={passwordLoading} style={{ marginTop: 16 }}>
                  {passwordLoading ? (
                    <><span className="profile-spinner" /> Verifying…</>
                  ) : (
                    <><span className="profile-submit-shine" /> ✔️ Continue</>
                  )}
                </button>
                <button type="button" className="profile-back-btn" onClick={() => resetPasswordForm(1)}>
                  ← Back to email
                </button>
              </>
            )}

            {/* Step 3: New password */}
            {passwordStep === 3 && (
              <>
                <div className="profile-field">
                  <label className="profile-label" htmlFor="pw-new">New Password</label>
                  <div className="profile-input-wrap">
                    <span className="profile-input-icon">🔒</span>
                    <input
                      id="pw-new"
                      type="password"
                      className="profile-input"
                      placeholder="Minimum 6 characters"
                      value={passwordForm.newPassword}
                      onChange={(e) => setPasswordForm(f => ({ ...f, newPassword: e.target.value }))}
                      required
                    />
                  </div>
                </div>
                <div className="profile-field">
                  <label className="profile-label" htmlFor="pw-confirm">Confirm Password</label>
                  <div className="profile-input-wrap">
                    <span className="profile-input-icon">🔒</span>
                    <input
                      id="pw-confirm"
                      type="password"
                      className="profile-input"
                      placeholder="Repeat your password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm(f => ({ ...f, confirmPassword: e.target.value }))}
                      required
                    />
                  </div>
                </div>
                <button type="submit" className="profile-submit" disabled={passwordLoading}>
                  {passwordLoading ? (
                    <><span className="profile-spinner" /> Saving…</>
                  ) : (
                    <><span className="profile-submit-shine" /> 🔐 Change Password</>
                  )}
                </button>
                <button type="button" className="profile-back-btn" onClick={() => resetPasswordForm(2)}>
                  ← Back to verification code
                </button>
              </>
            )}
          </form>
        </div>

        {/* Footer */}
        <div className="profile-footer-link">
          <Link to="/">← Back to Home</Link>
        </div>
      </div>
    </div>
  );
}