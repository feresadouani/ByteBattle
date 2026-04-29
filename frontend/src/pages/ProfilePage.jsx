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
  const { user, loading: authLoading, refetch, logout } = useAuth();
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

  // ── Delete account state ──
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  // ── 2FA enable state (popup) ──
  const [twoFaOpen, setTwoFaOpen] = useState(false);
  const [twoFaStep, setTwoFaStep] = useState(1); // 1: email, 2: code
  const [twoFaEmail, setTwoFaEmail] = useState('');
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaError, setTwoFaError] = useState(null);
  const [twoFaSuccess, setTwoFaSuccess] = useState(null);

  // ── 2FA disable state (popup) ──
  const [twoFaDisableOpen, setTwoFaDisableOpen] = useState(false);
  const [twoFaDisableStep, setTwoFaDisableStep] = useState(1); // 1: send code, 2: confirm
  const [twoFaDisableCode, setTwoFaDisableCode] = useState('');
  const [twoFaDisableLoading, setTwoFaDisableLoading] = useState(false);
  const [twoFaDisableError, setTwoFaDisableError] = useState(null);
  const [twoFaDisableSuccess, setTwoFaDisableSuccess] = useState(null);

  const [twoFaCardMessage, setTwoFaCardMessage] = useState(null);
  const [backupLoading, setBackupLoading] = useState(false);
  const [backupError, setBackupError] = useState(null);
  const [backupSuccess, setBackupSuccess] = useState(null);

  // ── Coder Type (ML clustering) ──
  const [coderType, setCoderType] = useState(null);
  const [coderTypeLoading, setCoderTypeLoading] = useState(false);
  const [coderTypeError, setCoderTypeError] = useState(null);

  // ── Badges (gamification) ──
  const [earnedBadges, setEarnedBadges] = useState([]);
  const [badgesLoading, setBadgesLoading] = useState(false);
  const [badgesError, setBadgesError] = useState(null);

  // ── Badge details popup ──
  const [badgeOpen, setBadgeOpen] = useState(false);
  const [selectedBadge, setSelectedBadge] = useState(null);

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

      // Default 2FA email to user's current email unless already set
      setTwoFaEmail(user.twoFactorEmail || user.email || '');
    }
  }, [user]);

  const fetchBadges = async () => {
    if (!user?._id) return;
    setBadgesError(null);
    setBadgesLoading(true);
    try {
      const { data } = await axios.get(`${API}/badges/me`, { withCredentials: true });
      setEarnedBadges(Array.isArray(data) ? data : []);
    } catch (err) {
      setBadgesError(err.response?.data?.message || 'Error loading badges.');
      setEarnedBadges([]);
    } finally {
      setBadgesLoading(false);
    }
  };

  const fetchCoderType = async () => {
    if (!user?._id) return;
    setCoderTypeLoading(true);
    setCoderTypeError(null);
    try {
      const { data } = await axios.get(`${API}/ml/coder-type`, { withCredentials: true });
      setCoderType(data);
    } catch {
      setCoderTypeError('Could not load coder type. Make sure the ML service is running.');
    } finally {
      setCoderTypeLoading(false);
    }
  };

  const openBadgePopup = (badge) => {
    setSelectedBadge(badge || null);
    setBadgeOpen(true);
  };

  const closeBadgePopup = () => {
    setBadgeOpen(false);
    setSelectedBadge(null);
  };

  useEffect(() => {
    fetchBadges();
    fetchCoderType();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  const openTwoFaPopup = () => {
    setTwoFaError(null);
    setTwoFaSuccess(null);
    setTwoFaCode('');
    setTwoFaStep(1);
    setTwoFaEmail(user?.twoFactorEmail || user?.email || '');
    setTwoFaOpen(true);
  };

  const closeTwoFaPopup = () => {
    setTwoFaOpen(false);
    setTwoFaError(null);
    setTwoFaSuccess(null);
    setTwoFaCode('');
    setTwoFaStep(1);
  };

  const handleTwoFaSendCode = async (e) => {
    e.preventDefault();
    setTwoFaError(null);
    setTwoFaSuccess(null);

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(twoFaEmail)) {
      setTwoFaError('Please enter a valid email address.');
      return;
    }

    setTwoFaLoading(true);
    try {
      await axios.post(`${API}/auth/2fa/enable/initiate`, { email: twoFaEmail }, { withCredentials: true });
      setTwoFaSuccess('Verification code sent. Check your inbox.');
      setTwoFaStep(2);
    } catch (err) {
      setTwoFaError(err.response?.data?.message || 'Error sending 2FA confirmation code.');
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleTwoFaConfirm = async (e) => {
    e.preventDefault();
    setTwoFaError(null);
    setTwoFaSuccess(null);

    if (!twoFaCode || twoFaCode.trim().length < 6) {
      setTwoFaError('Please enter the 6-character code.');
      return;
    }

    setTwoFaLoading(true);
    try {
      await axios.post(
        `${API}/auth/2fa/enable/confirm`,
        { email: twoFaEmail, code: twoFaCode.trim().toUpperCase() },
        { withCredentials: true },
      );
      await refetch();
      await fetchBadges();
      setTwoFaSuccess('2FA enabled successfully.');
      setTimeout(() => closeTwoFaPopup(), 800);
    } catch (err) {
      setTwoFaError(err.response?.data?.message || 'Invalid or expired verification code.');
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleDisableTwoFa = async () => {
    // Disable now requires verification code
    setTwoFaCardMessage(null);
    setBackupError(null);
    setBackupSuccess(null);
    setTwoFaDisableError(null);
    setTwoFaDisableSuccess(null);
    setTwoFaDisableCode('');
    setTwoFaDisableStep(1);
    setTwoFaDisableOpen(true);
  };

  const closeTwoFaDisablePopup = () => {
    setTwoFaDisableOpen(false);
    setTwoFaDisableError(null);
    setTwoFaDisableSuccess(null);
    setTwoFaDisableCode('');
    setTwoFaDisableStep(1);
  };

  const handleTwoFaDisableSendCode = async (e) => {
    e.preventDefault();
    setTwoFaDisableError(null);
    setTwoFaDisableSuccess(null);
    setTwoFaDisableLoading(true);
    try {
      await axios.post(`${API}/auth/2fa/disable/initiate`, {}, { withCredentials: true });
      setTwoFaDisableSuccess('Verification code sent. Check your inbox.');
      setTwoFaDisableStep(2);
    } catch (err) {
      setTwoFaDisableError(err.response?.data?.message || 'Error sending 2FA disable code.');
    } finally {
      setTwoFaDisableLoading(false);
    }
  };

  const handleTwoFaDisableConfirm = async (e) => {
    e.preventDefault();
    setTwoFaDisableError(null);
    setTwoFaDisableSuccess(null);

    const normalized = (twoFaDisableCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    if (!normalized || normalized.length < 6) {
      setTwoFaDisableError('Please enter the 6-character code.');
      return;
    }

    setTwoFaDisableLoading(true);
    try {
      await axios.post(`${API}/auth/2fa/disable/confirm`, { code: normalized }, { withCredentials: true });
      await refetch();
      await fetchBadges();
      setTwoFaCardMessage('2FA disabled successfully.');
      setTimeout(() => closeTwoFaDisablePopup(), 800);
    } catch (err) {
      setTwoFaDisableError(err.response?.data?.message || 'Invalid or expired verification code.');
    } finally {
      setTwoFaDisableLoading(false);
    }
  };

  // Reset multi-step flows on hard refresh / bfcache restore
  useEffect(() => {
    const resetFlows = () => {
      // Cancel change-password verification steps
      resetPasswordForm(1);
      setVerificationCountdown(0);

      // Close any 2FA popups and clear transient messages
      closeTwoFaPopup();
      closeTwoFaDisablePopup();
      setTwoFaCardMessage(null);
      setBackupError(null);
      setBackupSuccess(null);
    };

    resetFlows();

    const onPageShow = (event) => {
      if (event?.persisted) resetFlows();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDownloadBackupCodes = async () => {
    setBackupError(null);
    setBackupSuccess(null);
    setTwoFaCardMessage(null);
    setBackupLoading(true);
    try {
      const res = await axios.post(
        `${API}/auth/2fa/backup-codes/download`,
        {},
        { withCredentials: true, responseType: 'blob' },
      );

      const blob = new Blob([res.data], { type: 'text/plain;charset=utf-8' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'loc-2fa-backup-codes.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      await refetch();
      setBackupSuccess('Backup codes downloaded. Store them safely.');
    } catch (err) {
      const msg = err.response?.data?.message;
      setBackupError(msg || 'Error downloading backup codes.');
    } finally {
      setBackupLoading(false);
    }
  };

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
      setVerificationCountdown(600);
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

  const handleDeleteAccount = async () => {
    setDeleteError(null);
    if (!user?._id) return;

    const ok = window.confirm(
      'This will permanently delete your account and you will be logged out.\n\nDo you want to continue?'
    );
    if (!ok) return;

    setDeleteLoading(true);
    try {
      await axios.delete(`${API}/user/me`, { withCredentials: true });
      await logout();
      navigate('/login', { replace: true });
    } catch (err) {
      setDeleteError(err.response?.data?.message || 'Error deleting account.');
    } finally {
      setDeleteLoading(false);
    }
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

        <nav className="profile-quick-links" aria-label="Quick Links">
          <Link to="/hackathons" className="profile-quick-link">
            Hackathons
          </Link>
          <Link to="/competitions" className="profile-quick-link">
            Competitions
          </Link>
          <Link to="/history" className="profile-quick-link">
            Historique
          </Link>
        </nav>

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

            </div>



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

        {/* ── Coder Type (ML) ─────────────────────────────────────── */}
        <div className="profile-card">
          <div className="profile-card-header">
            <div className="profile-card-icon">🤖</div>
            <h3 className="profile-card-title">Coder Type</h3>
          </div>

          {coderTypeLoading && <div className="profile-hint">Analyzing your coding habits…</div>}

          {coderTypeError && !coderTypeLoading && (
            <div className="profile-hint profile-hint--warn">{coderTypeError}</div>
          )}

          {coderType && !coderTypeLoading && (
            coderType.locked ? (
              <div className="coder-type-locked">
                <span className="coder-type-lock-icon">🔒</span>
                <p className="coder-type-lock-title">Not unlocked yet</p>
                <p className="coder-type-lock-sub">
                  Play <strong>{coderType.matchesRequired - coderType.matchesPlayed}</strong> more match{coderType.matchesRequired - coderType.matchesPlayed !== 1 ? 'es' : ''} to reveal your Coder Type
                </p>
                <div className="coder-type-lock-bar-wrap">
                  <div className="coder-type-lock-bar">
                    <div
                      className="coder-type-lock-fill"
                      style={{ width: `${(coderType.matchesPlayed / coderType.matchesRequired) * 100}%` }}
                    />
                  </div>
                  <span className="coder-type-lock-count">
                    {coderType.matchesPlayed} / {coderType.matchesRequired} matches
                  </span>
                </div>
              </div>
            ) : (
              <div className="coder-type-body">
                <div className="coder-type-badge" style={{ borderColor: coderType.color }}>
                  <span className="coder-type-icon">{coderType.icon}</span>
                  <div>
                    <span className="coder-type-label" style={{ color: coderType.color }}>
                      {coderType.label}
                    </span>
                    <p className="coder-type-desc">{coderType.description}</p>
                  </div>
                </div>

                <div className="coder-type-stats">
                  <div className="coder-type-stat">
                    <span className="coder-type-stat-val">{coderType.stats.activeDays}</span>
                    <span className="coder-type-stat-lbl">Active Days</span>
                  </div>
                  <div className="coder-type-stat">
                    <span className="coder-type-stat-val">{coderType.stats.problemsSolved}</span>
                    <span className="coder-type-stat-lbl">Stages Solved</span>
                  </div>
                  <div className="coder-type-stat">
                    <span className="coder-type-stat-val">
                      {['Easy', 'Medium', 'Hard'][coderType.stats.avgDifficultyLevel - 1] ?? 'Easy'}
                    </span>
                    <span className="coder-type-stat-lbl">Avg Difficulty</span>
                  </div>
                </div>

                <div className="coder-type-tip">
                  <span className="coder-type-tip-label">Tip</span>
                  {coderType.tip}
                </div>
              </div>
            )
          )}
        </div>

        {/* ── Earned badges (gamification) ───────────────────────── */}
        <div className="profile-card">
          <div className="profile-card-header">
            <div className="profile-card-icon">🏅</div>
            <h3 className="profile-card-title">Badges</h3>
          </div>

          {badgesError && (
            <div className="profile-alert profile-alert--error" style={{ marginBottom: 12 }}>
              ⚠️ {badgesError}
            </div>
          )}

          {badgesLoading ? (
            <div className="profile-hint">Loading badges…</div>
          ) : earnedBadges.length === 0 ? (
            <div className="profile-hint">No badges at the moment.</div>
          ) : (
            <div className="profile-earned-badges">
              {earnedBadges.map((b) => (
                <div
                  key={`${b.key}-${String(b.earnedAt)}`}
                  className="profile-earned-badge"
                  title={`${b.name}${b.description ? ` — ${b.description}` : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => openBadgePopup(b)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openBadgePopup(b);
                    }
                  }}
                >
                  {b.imagePath ? (
                    <img
                      className="profile-earned-badge-img"
                      src={`${API}${b.imagePath}`}
                      alt={b.name}
                      loading="lazy"
                    />
                  ) : (
                    <div className="profile-earned-badge-img profile-earned-badge-img--placeholder">
                      {String(b.name || b.key || '?').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="profile-earned-badge-meta">
                    <span className="profile-earned-badge-name">{b.name}</span>
                    <span className="profile-earned-badge-date">
                      Earned {new Date(b.earnedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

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

        {/* ── Two-Factor Authentication card ───────────────────────── */}
        <div className="profile-card">
          <div className="profile-card-header">
            <div className="profile-card-icon">🛡️</div>
            <h3 className="profile-card-title">Two-Factor Authentication (2FA)</h3>
          </div>

          {twoFaCardMessage && (
            <div className="profile-alert profile-alert--neutral" style={{ marginBottom: 12 }}>
              ℹ️ {twoFaCardMessage}
            </div>
          )}

          <div className={`profile-alert ${user?.twoFactorEnabled ? 'profile-alert--neutral' : 'profile-alert--neutral'}`} style={{ marginBottom: 16 }}>
            {user?.twoFactorEnabled ? (
              <>✅ 2FA is enabled{user?.twoFactorEmail ? <> (Email: <strong style={{ color: '#fff' }}>{user.twoFactorEmail}</strong>)</> : null}.</>
            ) : (
              <>🔒 2FA is currently disabled. Enable it to require a code on every login.</>
            )}
          </div>

          <button
            type="button"
            className="profile-submit"
            onClick={openTwoFaPopup}
            disabled={!!user?.twoFactorEnabled}
          >
            <span className="profile-submit-shine" />
            {user?.twoFactorEnabled ? '2FA Enabled' : 'Enable 2FA'}
          </button>

          {user?.twoFactorEnabled && (
            <>
              <button
                type="button"
                className="profile-back-btn profile-back-btn--danger"
                style={{ marginTop: 14 }}
                onClick={handleDisableTwoFa}
              >
                🧯 Disable 2FA
              </button>

              <div style={{ marginTop: 18 }}>
                <div className="profile-hint" style={{ marginBottom: 10 }}>
                  Backup codes (download once). Use them if you can’t access your email.
                </div>

                {backupError && (
                  <div className="profile-alert profile-alert--error" style={{ marginBottom: 12 }}>
                    ⚠️ {backupError}
                  </div>
                )}
                {backupSuccess && (
                  <div className="profile-alert profile-alert--success" style={{ marginBottom: 12 }}>
                    ✅ {backupSuccess}
                  </div>
                )}

                <button
                  type="button"
                  className="profile-submit"
                  onClick={handleDownloadBackupCodes}
                  disabled={backupLoading || !!user?.twoFactorBackupCodesGenerated}
                >
                  <span className="profile-submit-shine" />
                  {user?.twoFactorBackupCodesGenerated ? 'Backup Codes Generated' : (backupLoading ? 'Downloading…' : 'Download Backup Codes')}
                </button>
              </div>
            </>
          )}
        </div>

        {/* ── Danger Zone ───────────────────────────────────────────── */}
        <div className="profile-card">
          <div className="profile-card-header">
            <div className="profile-card-icon">🗑️</div>
            <h3 className="profile-card-title">Danger Zone</h3>
          </div>

          <div className="profile-hint" style={{ marginBottom: 12 }}>
            Deleting your account is permanent. Your profile and progress will be removed.
          </div>

          {deleteError && (
            <div className="profile-alert profile-alert--error" style={{ marginBottom: 12 }}>
              ⚠️ {deleteError}
            </div>
          )}

          <button
            type="button"
            className="profile-back-btn profile-back-btn--danger"
            onClick={handleDeleteAccount}
            disabled={deleteLoading}
          >
            {deleteLoading ? 'Deleting…' : 'Delete my account'}
          </button>
        </div>

        {/* Footer */}
        <div className="profile-footer-link">
          <Link to="/">← Back to Home</Link>
        </div>
      </div>

      {/* ── 2FA Popup ─────────────────────────────────────────────── */}
      {twoFaOpen && (
        <div className="profile-modal-overlay" onMouseDown={closeTwoFaPopup}>
          <div className="profile-modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="profile-modal-header">
              <h3 className="profile-modal-title">Enable 2FA</h3>
              <button type="button" className="profile-modal-close" onClick={closeTwoFaPopup} aria-label="Close">
                ✕
              </button>
            </div>

            {twoFaError && (
              <div className="profile-alert profile-alert--error" style={{ marginBottom: 12 }}>
                ⚠️ {twoFaError}
              </div>
            )}
            {twoFaSuccess && (
              <div className="profile-alert profile-alert--success" style={{ marginBottom: 12 }}>
                ✅ {twoFaSuccess}
              </div>
            )}

            {twoFaStep === 1 && (
              <form onSubmit={handleTwoFaSendCode}>
                <div className="profile-field">
                  <label className="profile-label" htmlFor="twofa-email">Email Address</label>
                  <div className="profile-input-wrap">
                    <span className="profile-input-icon">✉️</span>
                    <input
                      id="twofa-email"
                      type="email"
                      className="profile-input"
                      placeholder="your@email.com"
                      value={twoFaEmail}
                      onChange={(e) => setTwoFaEmail(e.target.value)}
                      required
                      autoFocus
                    />
                  </div>
                  <p className="profile-hint">We’ll send a confirmation code to this email.</p>
                </div>

                <button type="submit" className="profile-submit" disabled={twoFaLoading}>
                  {twoFaLoading ? (
                    <><span className="profile-spinner" /> Sending…</>
                  ) : (
                    <><span className="profile-submit-shine" /> 📨 Send Code</>
                  )}
                </button>
              </form>
            )}

            {twoFaStep === 2 && (
              <form onSubmit={handleTwoFaConfirm}>
                <div className="profile-field">
                  <label className="profile-label" htmlFor="twofa-code">Verification Code</label>
                  <div className="profile-input-wrap">
                    <span className="profile-input-icon">🔑</span>
                    <input
                      id="twofa-code"
                      type="text"
                      className="profile-input"
                      placeholder="E.g. ABC123"
                      value={twoFaCode}
                      onChange={(e) => setTwoFaCode(e.target.value.toUpperCase())}
                      required
                      autoFocus
                    />
                  </div>
                  <p className="profile-hint">Enter the code from the email (expires in 10 minutes).</p>
                </div>

                <button type="submit" className="profile-submit" disabled={twoFaLoading}>
                  {twoFaLoading ? (
                    <><span className="profile-spinner" /> Confirming…</>
                  ) : (
                    <><span className="profile-submit-shine" /> ✅ Confirm 2FA</>
                  )}
                </button>

                <button type="button" className="profile-back-btn" onClick={() => { setTwoFaStep(1); setTwoFaError(null); setTwoFaSuccess(null); }}>
                  ← Back
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Disable 2FA Popup ───────────────────────────────────── */}
      {twoFaDisableOpen && (
        <div className="profile-modal-overlay" onMouseDown={closeTwoFaDisablePopup}>
          <div className="profile-modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="profile-modal-header">
              <h3 className="profile-modal-title">Disable 2FA</h3>
              <button type="button" className="profile-modal-close" onClick={closeTwoFaDisablePopup} aria-label="Close">
                ✕
              </button>
            </div>

            {twoFaDisableError && (
              <div className="profile-alert profile-alert--error" style={{ marginBottom: 12 }}>
                ⚠️ {twoFaDisableError}
              </div>
            )}
            {twoFaDisableSuccess && (
              <div className="profile-alert profile-alert--success" style={{ marginBottom: 12 }}>
                ✅ {twoFaDisableSuccess}
              </div>
            )}

            {twoFaDisableStep === 1 && (
              <form onSubmit={handleTwoFaDisableSendCode}>
                <p className="profile-hint" style={{ marginBottom: 14 }}>
                  For security, disabling 2FA requires a verification code sent to your 2FA email.
                </p>

                <button type="submit" className="profile-submit" disabled={twoFaDisableLoading}>
                  {twoFaDisableLoading ? (
                    <><span className="profile-spinner" /> Sending…</>
                  ) : (
                    <><span className="profile-submit-shine" /> 📨 Send Disable Code</>
                  )}
                </button>
              </form>
            )}

            {twoFaDisableStep === 2 && (
              <form onSubmit={handleTwoFaDisableConfirm}>
                <div className="profile-field">
                  <label className="profile-label" htmlFor="twofa-disable-code">Verification Code</label>
                  <div className="profile-input-wrap">
                    <span className="profile-input-icon">🔑</span>
                    <input
                      id="twofa-disable-code"
                      type="text"
                      className="profile-input"
                      placeholder="E.g. ABC123"
                      value={twoFaDisableCode}
                      onChange={(e) => setTwoFaDisableCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
                      required
                      autoFocus
                      autoComplete="off"
                    />
                  </div>
                  <p className="profile-hint">Enter the code from the email (expires in 10 minutes).</p>
                </div>

                <button type="submit" className="profile-submit" disabled={twoFaDisableLoading}>
                  {twoFaDisableLoading ? (
                    <><span className="profile-spinner" /> Disabling…</>
                  ) : (
                    <><span className="profile-submit-shine" /> 🧯 Confirm Disable</>
                  )}
                </button>

                <button type="button" className="profile-back-btn" onClick={() => { setTwoFaDisableStep(1); setTwoFaDisableError(null); setTwoFaDisableSuccess(null); }}>
                  ← Back
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ── Badge details popup ─────────────────────────────────── */}
      {badgeOpen && selectedBadge && (
        <div className="profile-modal-overlay" onMouseDown={closeBadgePopup}>
          <div className="profile-modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="profile-modal-header">
              <h3 className="profile-modal-title">Badge Details</h3>
              <button type="button" className="profile-modal-close" onClick={closeBadgePopup} aria-label="Close">
                ✕
              </button>
            </div>

            <div className="profile-badge-detail">
              {selectedBadge.imagePath ? (
                <img
                  className="profile-badge-detail-img"
                  src={`${API}${selectedBadge.imagePath}`}
                  alt={selectedBadge.name}
                />
              ) : (
                <div className="profile-badge-detail-img profile-earned-badge-img--placeholder">
                  {String(selectedBadge.name || selectedBadge.key || '?').slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="profile-badge-detail-meta">
                <div className="profile-badge-detail-name">{selectedBadge.name}</div>
                {selectedBadge.description ? (
                  <div className="profile-badge-detail-desc">{selectedBadge.description}</div>
                ) : null}
                <div className="profile-badge-detail-earned">
                  Earned: <strong>{new Date(selectedBadge.earnedAt).toLocaleString()}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}