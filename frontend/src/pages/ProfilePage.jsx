import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

const API = 'http://localhost:3000';

export default function ProfilePage() {
  const { user, loading: authLoading, refetch } = useAuth();
  const navigate = useNavigate();
  const [profileForm, setProfileForm] = useState({ firstname: '', lastname: '', email: '', profilePicture: '' });
  const [passwordForm, setPasswordForm] = useState({
    email: '',
    verificationCode: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordStep, setPasswordStep] = useState(1); // 1: email, 2: verification code, 3: new password
  const [profileError, setProfileError] = useState(null);
  const [profileSuccess, setProfileSuccess] = useState(null);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSuccess, setPasswordSuccess] = useState(null);
  const [verificationSent, setVerificationSent] = useState(false);
  const [verificationCountdown, setVerificationCountdown] = useState(0);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login', { replace: true });
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (user) {
      const currentPreview = user.profilePicture ? `${API}${user.profilePicture}` : `${API}/public/img/default_user_icon.png`;
      setProfileForm({
        firstname: user.firstname || '',
        lastname: user.lastname || '',
        email: user.email || '',
        profilePicture: user.profilePicture || '/public/img/default_user_icon.png',
      });
      setImagePreview(currentPreview);
      setPasswordForm(prev => ({
        ...prev,
        email: user.email || '',
      }));
    }
  }, [user]);

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
      setProfileError('Please select a valid image file.');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      setProfileError('Image must not exceed 5MB.');
      return;
    }

    setSelectedImage(file);
    setProfileError(null);

    // Create preview
    const reader = new FileReader();
    reader.onloadend = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    const files = e.dataTransfer.files;
    if (files && files[0]) {
      const file = files[0];
      
      // Validate file type
      if (!file.type.startsWith('image/')) {
        setProfileError('Please select a valid image file.');
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        setProfileError('Image must not exceed 5MB.');
        return;
      }

      setSelectedImage(file);
      setProfileError(null);

      // Create preview
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  // Countdown timer for resending verification code
  useEffect(() => {
    if (verificationCountdown > 0) {
      const timer = setTimeout(() => setVerificationCountdown(verificationCountdown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [verificationCountdown]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!user?._id) return;
    setProfileLoading(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      const formData = new FormData();
      formData.append('firstname', profileForm.firstname.trim());
      formData.append('lastname', profileForm.lastname.trim());
      formData.append('email', profileForm.email.trim());

      if (selectedImage) {
        formData.append('profilePicture', selectedImage);
      }

      const response = await axios.patch(
        `${API}/user/update/${user._id}`,
        formData,
        {
          withCredentials: true,
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );

      // Update local state with new profile picture if returned
      if (response.data?.user?.profilePicture) {
        setProfileForm((f) => ({ ...f, profilePicture: response.data.user.profilePicture }));
      }

      setSelectedImage(null);
      await refetch();
      setProfileSuccess('Profile updated successfully.');
      setProfileSuccess('Profile updated successfully.');
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Error updating profile.');
      setImagePreview(user.profilePicture ? `${API}${user.profilePicture}` : `${API}/public/img/default_user_icon.png`);
    } finally {
      setProfileLoading(false);
    }
  };

  const handleRequestVerificationCode = async (e) => {
    e.preventDefault();
    if (!user?._id) return;
    if (passwordForm.password !== passwordForm.confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }
    if (passwordForm.password.length < 6) {
      setPasswordError('Password must be at least 6 characters.');
      return;
    }
    setPasswordLoading(true);
    setPasswordError(null);
    setPasswordSuccess(null);
    try {
      await axios.post(
        `${API}/auth/password-change/initiate`,
        { email: passwordForm.email },
        { withCredentials: true }
      );
      setPasswordSuccess('Verification code sent to your email address.');
      setVerificationSent(true);
      setPasswordStep(2);
      setVerificationCountdown(300); // 5 minutes countdown
    } catch (err) {
      setPasswordError(
        err.response?.data?.message || 'Error sending verification code.'
      );
    } finally {
      setPasswordLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!user?._id) return;

    // Validate and verify code in step 2
    if (passwordStep === 2) {
      if (!passwordForm.verificationCode) {
        setPasswordError('Please enter the verification code.');
        return;
      }
      
      setPasswordLoading(true);
      setPasswordError(null);
      setPasswordSuccess(null);
      
      try {
        // Call the verify-code endpoint
        await axios.post(
          `${API}/auth/password-change/verify-code`,
          {
            userId: user._id,
            email: passwordForm.email,
            verificationCode: passwordForm.verificationCode,
          },
          { withCredentials: true }
        );
        
        // Code is correct, move to password change step
        setPasswordSuccess('Verification code is correct! Enter your new password.');
        setPasswordStep(3);
        setPasswordError(null);
      } catch (err) {
        setPasswordError(err.response?.data?.message || 'Invalid or expired verification code.');
      } finally {
        setPasswordLoading(false);
      }
      return;
    }

    // Validate and change password in step 3
    if (passwordStep === 3) {
      if (passwordForm.newPassword !== passwordForm.confirmPassword) {
        setPasswordError('Passwords do not match.');
        return;
      }
      if (passwordForm.newPassword.length < 6) {
        setPasswordError('Password must be at least 6 characters.');
        return;
      }

      setPasswordLoading(true);
      setPasswordError(null);
      setPasswordSuccess(null);
      try {
        // Call the change-password endpoint
        await axios.post(
          `${API}/auth/password-change/change-password`,
          {
            userId: user._id,
            email: passwordForm.email,
            newPassword: passwordForm.newPassword,
          },
          { withCredentials: true }
        );
        
        setPasswordForm({
          email: '',
          verificationCode: '',
          newPassword: '',
          confirmPassword: '',
        });
        setPasswordStep(1);
        setVerificationSent(false);
        setPasswordSuccess('Password changed successfully.');
        setTimeout(() => {
          setPasswordSuccess(null);
        }, 5000);
      } catch (err) {
        setPasswordError(err.response?.data?.message || 'Error changing password.');
      } finally {
        setPasswordLoading(false);
      }
    }
  };

  const handleBackToEmailStep = () => {
    setPasswordStep(1);
    setVerificationSent(false);
    setPasswordForm(prev => ({
      ...prev,
      verificationCode: '',
      newPassword: '',
      confirmPassword: '',
    }));
    setPasswordError(null);
    setPasswordSuccess(null);
  };

  const handleBackToCodeStep = () => {
    setPasswordStep(2);
    setPasswordForm(prev => ({
      ...prev,
      newPassword: '',
      confirmPassword: '',
    }));
    setPasswordError(null);
    setPasswordSuccess(null);
  };

  if (authLoading || !user) {
    return (
      <div className="body_bg">
        <Header />
        <section className="auth_section">
          <div className="container">
            <div className="row justify-content-center">
              <div className="col-lg-6 text-center py-5">
                <p className="auth_subtitle">Loading...</p>
              </div>
            </div>
          </div>
        </section>
        <Footer />
      </div>
    );
  }

  return (
    <div className="body_bg">
      <Header />
      <section className="auth_section">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-6 col-md-8">
              <h2 className="auth_title">My Profile</h2>
              <p className="auth_subtitle">Edit your personal information</p>

              {/* Formulaire profil */}
              <div className="auth_card profile_card">
                <h3 className="profile_section_title">Personal Information</h3>
                <h3 className="profile_section_title">Personal Information</h3>

                {/* Profile Picture Display and Upload */}
                <div className="profile_picture_section mb-4">
                  <div className="text-center mb-3">
                    <img
                      src={imagePreview}
                      alt="Profile"
                      style={{
                        width: '120px',
                        height: '120px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        border: '3px solid #ddd',
                      }}
                      onError={(e) => {
                        e.target.src = `${API}/public/img/default_user_icon.png`;
                      }}
                    />
                  </div>
                  <div className="text-center">
                    <small className="text-muted d-block mb-2">Current Profile Picture</small>
                  </div>
                </div>

                <form className="form-contact auth_form" onSubmit={handleProfileSubmit}>
                  {profileError && (
                    <div className="profile_message profile_message--error">
                      <i className="fas fa-exclamation-circle me-2" />
                      {profileError}
                    </div>
                  )}
                  {profileSuccess && (
                    <div className="profile_message profile_message--success">
                      <i className="fas fa-check-circle me-2" />
                      {profileSuccess}
                    </div>
                  )}
                  <div className="form-group">
                    <label htmlFor="profile-firstname">First Name</label>
                    <input
                      type="text"
                      id="profile-firstname"
                      className="form-control"
                      value={profileForm.firstname}
                      onChange={(e) => setProfileForm((f) => ({ ...f, firstname: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="profile-lastname">Last Name</label>
                    <input
                      type="text"
                      id="profile-lastname"
                      className="form-control"
                      value={profileForm.lastname}
                      onChange={(e) => setProfileForm((f) => ({ ...f, lastname: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="profile-email">Email</label>
                    <input
                      type="email"
                      id="profile-email"
                      className="form-control"
                      value={profileForm.email}
                      onChange={(e) => setProfileForm((f) => ({ ...f, email: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label>Profile Picture</label>
                    <div
                      onDragEnter={handleDrag}
                      onDragLeave={handleDrag}
                      onDragOver={handleDrag}
                      onDrop={handleDrop}
                      style={{
                        border: dragActive ? '2px dashed #4CAF50' : '2px dashed #ccc',
                        borderRadius: '8px',
                        padding: '30px',
                        textAlign: 'center',
                        backgroundColor: dragActive ? '#f0fff4' : '#f9f9f9',
                        transition: 'all 0.3s ease',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ fontSize: '48px', marginBottom: '12px' }}>
                        ☁️
                      </div>
                      <h5 style={{ color: '#333', marginBottom: '8px', fontSize: '16px', fontWeight: '600' }}>
                        Drag and drop your file here
                      </h5>
                      <p style={{ color: '#666', marginBottom: '12px', fontSize: '14px' }}>
                        Files supported: JPG, PNG, GIF
                      </p>
                      <p style={{ color: '#999', fontSize: '12px', marginBottom: '12px' }}>or</p>
                      <label
                        htmlFor="profile-picture"
                        style={{
                          display: 'inline-block',
                          padding: '8px 20px',
                          backgroundColor: '#4CAF50',
                          color: 'white',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '14px',
                          fontWeight: '500',
                          border: 'none',
                          transition: 'background-color 0.3s',
                        }}
                        onMouseEnter={(e) => (e.target.style.backgroundColor = '#45a049')}
                        onMouseLeave={(e) => (e.target.style.backgroundColor = '#4CAF50')}
                      >
                        Browse Files
                      </label>
                      <p style={{ color: '#999', fontSize: '12px', marginTop: '12px' }}>
                        Maximum size 5 MB
                      </p>
                      <input
                        type="file"
                        id="profile-picture"
                        accept="image/*"
                        onChange={handleImageChange}
                        style={{ display: 'none' }}
                      />
                    </div>
                  </div>
                  <button type="submit" className="btn_1 auth_btn" disabled={profileLoading}>
                    {profileLoading ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>
              </div>

              {/* Formulaire mot de passe - Nouvelle version avec vérification */}
              <div className="auth_card profile_card mt-4">
                <h3 className="profile_section_title">Change Password</h3>
                <form className="form-contact auth_form" onSubmit={handlePasswordSubmit}>
                  {passwordError && (
                    <div className="profile_message profile_message--error">
                      <i className="fas fa-exclamation-circle me-2" />
                      {passwordError}
                    </div>
                  )}
                  {passwordSuccess && (
                    <div className="profile_message profile_message--success">
                      <i className="fas fa-check-circle me-2" />
                      {passwordSuccess}
                    </div>
                  )}

                  {/* Step 1: Email */}
                  {passwordStep === 1 && (
                    <>
                      <div className="form-group">
                        <label htmlFor="password-email">Email Address</label>
                        <input
                          type="email"
                          id="password-email"
                          className="form-control"
                          placeholder="Your email address"
                          value={passwordForm.email}
                          onChange={(e) => setPasswordForm((f) => ({ ...f, email: e.target.value }))}
                          required
                        />
                        <small className="form-text text-muted d-block mt-2">
                          A verification code will be sent to this email.
                        </small>
                      </div>
                      <button
                        type="button"
                        className="btn_1 auth_btn"
                        disabled={passwordLoading}
                        onClick={handleRequestVerificationCode}
                      >
                        {passwordLoading ? 'Sending...' : 'Send Verification Code'}
                      </button>
                    </>
                  )}

                  {/* Step 2: Verification Code */}
                  {passwordStep === 2 && (
                    <>
                      <div className="form-group">
                        <label htmlFor="password-code">Verification Code</label>
                        <input
                          type="text"
                          id="password-code"
                          className="form-control"
                          placeholder="E.g. ABC123"
                          value={passwordForm.verificationCode}
                          onChange={(e) =>
                            setPasswordForm((f) => ({
                              ...f,
                              verificationCode: e.target.value.toUpperCase(),
                            }))
                          }
                          required
                        />
                        <small className="form-text text-muted d-block mt-2">
                          Please enter the code received by email. The code expires in 10 minutes.
                        </small>
                      </div>
                      <div className="form-group">
                        <button
                          type="submit"
                          className="btn_1 auth_btn"
                          disabled={passwordLoading}
                        >
                          {passwordLoading ? 'Verifying...' : 'Continue'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-link"
                          onClick={handleBackToEmailStep}
                          style={{ marginLeft: '10px' }}
                        >
                          Back
                        </button>
                      </div>
                      {verificationCountdown > 0 && (
                        <small className="form-text text-muted d-block">
                          Code expires in: {Math.floor(verificationCountdown / 60)}:{String(verificationCountdown % 60).padStart(2, '0')}
                        </small>
                      )}
                    </>
                  )}

                  {/* Step 3: New Password */}
                  {passwordStep === 3 && (
                    <>
                      <div className="form-group">
                        <label htmlFor="password-new">New Password</label>
                        <input
                          type="password"
                          id="password-new"
                          className="form-control"
                          placeholder="Minimum 6 characters"
                          value={passwordForm.newPassword}
                          onChange={(e) =>
                            setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))
                          }
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="password-confirm">Confirm Password</label>
                        <input
                          type="password"
                          id="password-confirm"
                          className="form-control"
                          placeholder="Confirm password"
                          value={passwordForm.confirmPassword}
                          onChange={(e) =>
                            setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))
                          }
                          required
                        />
                      </div>
                      <div className="form-group">
                        <button type="submit" className="btn_1 auth_btn" disabled={passwordLoading}>
                          {passwordLoading ? 'Saving...' : 'Change Password'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-link"
                          onClick={handleBackToCodeStep}
                          style={{ marginLeft: '10px' }}
                        >
                          Back
                        </button>
                      </div>
                    </>
                  )}
                </form>
              </div>

              <p className="auth_footer_text mt-4">
                <Link to="/">Back to Home</Link>
              </p>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
