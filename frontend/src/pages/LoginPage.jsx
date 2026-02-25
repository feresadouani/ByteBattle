import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
import './Auth.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const { refetch } = useAuth();
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [showVerificationModal, setShowVerificationModal] = useState(false);
  const [showPasswordResetModal, setShowPasswordResetModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [userId, setUserId] = useState('');
  const [loginError, setLoginError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoginError('');
    try {
      await axios.post(
        `${API_BASE_URL}/auth/login`,
        {
          email: e.target.email.value,
          password: e.target.password.value
        },
        { withCredentials: true }
      );
      await refetch();
      const { data } = await axios.get(`${API_BASE_URL}/auth/me`, { withCredentials: true });
      if (data?.role === "ADMIN") navigate("/dashboard");
      else navigate("/");
    } catch (err) {
      setLoginError(err.response?.data?.message || 'Email or password incorrect.');
    }
  };

  const handleForgotPasswordClick = () => {
    setShowForgotModal(true);
    setErrorMessage('');
    setSuccessMessage('');
    setForgotEmail('');
  };

  const handleSendVerificationCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const response = await axios.post(
        `${API_BASE_URL}/auth/password-change/initiate`,
        { email: forgotEmail }
      );
      
      // Get user ID from email
      const userResponse = await axios.get(`${API_BASE_URL}/user/by-email/${forgotEmail}`);
      if (!userResponse.data || !userResponse.data._id) {
        setErrorMessage('User not found.');
        setLoading(false);
        return;
      }
      setUserId(userResponse.data._id);
      
      setSuccessMessage('A verification code has been sent to your email.');
      setTimeout(() => {
        setShowForgotModal(false);
        setShowVerificationModal(true);
        setSuccessMessage('');
      }, 1500);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Error sending verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyCode = async (e) => {
    e.preventDefault();
    setLoading(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      await axios.post(
        `${API_BASE_URL}/auth/password-change/verify-code`,
        {
          userId: userId,
          email: forgotEmail,
          verificationCode: verificationCode
        }
      );
      
      setSuccessMessage('Verification code is correct!');
      setTimeout(() => {
        setShowVerificationModal(false);
        setShowPasswordResetModal(true);
        setSuccessMessage('');
      }, 1500);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Invalid verification code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');

    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    if (newPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }

    setLoading(true);

    try {
      await axios.post(
        `${API_BASE_URL}/auth/password-change/change-password`,
        {
          userId: userId,
          email: forgotEmail,
          newPassword: newPassword
        }
      );
      
      setSuccessMessage('Password reset successfully!');
      setTimeout(() => {
        setShowPasswordResetModal(false);
        setForgotEmail('');
        setVerificationCode('');
        setNewPassword('');
        setConfirmPassword('');
        setUserId('');
        setSuccessMessage('');
      }, 1500);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Error resetting password.');
    } finally {
      setLoading(false);
    }
  };

  const closeForgotModal = () => {
    setShowForgotModal(false);
    setErrorMessage('');
    setSuccessMessage('');
    setForgotEmail('');
  };

  const closeVerificationModal = () => {
    setShowVerificationModal(false);
    setErrorMessage('');
    setSuccessMessage('');
    setVerificationCode('');
  };

  const closePasswordResetModal = () => {
    setShowPasswordResetModal(false);
    setErrorMessage('');
    setSuccessMessage('');
    setNewPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="body_bg">
      <Header />
      <section className="auth_section">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-5 col-md-7">
              <div className="auth_card">
                <h2 className="auth_title">Sign In</h2>
                <p className="auth_subtitle">Sign in to your account</p>
                {loginError && <div className="alert_error" style={{ marginBottom: '20px' }}>{loginError}</div>}
                <form className="form-contact auth_form" onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label htmlFor="login-email">Email</label>
                    <input
                      type="text"
                      id="login-email"
                      className="form-control"
                      placeholder="Email or username"
                      name="email"
                      autoComplete="username"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="login-password">Password</label>
                    <input
                      type="password"
                      id="login-password"
                      className="form-control"
                      placeholder="Password"
                      name="password"
                      autoComplete="current-password"
                    />
                  </div>
                  <button type="submit" className="btn_1 auth_btn">
                    Sign In
                  </button>
                </form>
                <div className="auth_links">
                  <p className="auth_footer_text">
                    Don't have an account? <Link to="/signup">Sign Up</Link>
                  </p>
                  <button 
                    type="button" 
                    className="forgot_password_link"
                    onClick={handleForgotPasswordClick}
                  >
                    Forgot Password?
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="modal_overlay" onClick={closeForgotModal}>
          <div className="modal_content" onClick={(e) => e.stopPropagation()}>
            <button className="modal_close_btn" onClick={closeForgotModal}>×</button>
            <h3 className="modal_title">Reset Your Password</h3>
            <p className="modal_subtitle">Enter your email address to receive a verification code</p>
            
            {errorMessage && <div className="alert_error">{errorMessage}</div>}
            {successMessage && <div className="alert_success">{successMessage}</div>}

            <form onSubmit={handleSendVerificationCode}>
              <div className="form-group">
                <label htmlFor="forgot-email">Email Address</label>
                <input
                  type="email"
                  id="forgot-email"
                  className="form-control"
                  placeholder="Your email address"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  required
                />
              </div>
              <button 
                type="submit" 
                className="btn_1 modal_btn"
                disabled={loading}
              >
                {loading ? 'Sending...' : 'Send Code'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Verification Code Modal */}
      {showVerificationModal && (
        <div className="modal_overlay" onClick={closeVerificationModal}>
          <div className="modal_content" onClick={(e) => e.stopPropagation()}>
            <button className="modal_close_btn" onClick={closeVerificationModal}>×</button>
            <h3 className="modal_title">Verify Your Code</h3>
            <p className="modal_subtitle">Enter the verification code sent to {forgotEmail}</p>
            
            {errorMessage && <div className="alert_error">{errorMessage}</div>}
            {successMessage && <div className="alert_success">{successMessage}</div>}

            <form onSubmit={handleVerifyCode}>
              <div className="form-group">
                <label htmlFor="verification-code">Verification Code</label>
                <input
                  type="text"
                  id="verification-code"
                  className="form-control code-input"
                  placeholder="E.g. ABC123"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.toUpperCase())}
                  maxLength="6"
                  required
                />
              </div>
              <button 
                type="submit" 
                className="btn_1 modal_btn"
                disabled={loading}
              >
                {loading ? 'Verifying...' : 'Verify Code'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Password Reset Modal */}
      {showPasswordResetModal && (
        <div className="modal_overlay" onClick={closePasswordResetModal}>
          <div className="modal_content" onClick={(e) => e.stopPropagation()}>
            <button className="modal_close_btn" onClick={closePasswordResetModal}>×</button>
            <h3 className="modal_title">Set New Password</h3>
            <p className="modal_subtitle">Choose a secure password</p>
            
            {errorMessage && <div className="alert_error">{errorMessage}</div>}
            {successMessage && <div className="alert_success">{successMessage}</div>}

            <form onSubmit={handleResetPassword}>
              <div className="form-group">
                <label htmlFor="new-password">New Password</label>
                <input
                  type="password"
                  id="new-password"
                  className="form-control"
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  minLength="6"
                />
              </div>
              <div className="form-group">
                <label htmlFor="confirm-password">Confirm Password</label>
                <input
                  type="password"
                  id="confirm-password"
                  className="form-control"
                  placeholder="Confirm your password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  minLength="6"
                />
              </div>
              <button 
                type="submit" 
                className="btn_1 modal_btn"
                disabled={loading}
              >
                {loading ? 'Resetting...' : 'Reset Password'}
              </button>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
