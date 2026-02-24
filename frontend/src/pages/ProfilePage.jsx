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
  const [passwordForm, setPasswordForm] = useState({ password: '', confirmPassword: '' });
  const [selectedImage, setSelectedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [profileError, setProfileError] = useState(null);
  const [profileSuccess, setProfileSuccess] = useState(null);
  const [passwordError, setPasswordError] = useState(null);
  const [passwordSuccess, setPasswordSuccess] = useState(null);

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
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Error updating profile.');
      setImagePreview(user.profilePicture ? `${API}${user.profilePicture}` : `${API}/public/img/default_user_icon.png`);
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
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
      await axios.patch(
        `${API}/user/updatepassword/${user._id}`,
        { newPassword: passwordForm.password },
        { withCredentials: true }
      );
      setPasswordForm({ password: '', confirmPassword: '' });
      setPasswordSuccess('Password changed successfully.');
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Error changing password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  if (authLoading || !user) {
    return (
      <div className="body_bg">
        <Header />
        <section className="auth_section">
          <div className="container">
            <div className="row justify-content-center">
              <div className="col-lg-6 text-center py-5">
                <p className="auth_subtitle">Chargement...</p>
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
              <h2 className="auth_title" style={{ color: '#ffffff' }}><center>My Profile</center></h2>
              <p className="auth_subtitle">Update your personal information</p>

              {/* Formulaire profil */}
              <div className="auth_card profile_card">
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

              {/* Formulaire mot de passe */}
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
                  <div className="form-group">
                    <label htmlFor="profile-password">New Password</label>
                    <input
                      type="password"
                      id="profile-password"
                      className="form-control"
                      placeholder="Minimum 6 characters"
                      value={passwordForm.password}
                      onChange={(e) => setPasswordForm((f) => ({ ...f, password: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="profile-confirm">Confirm Password</label>
                    <input
                      type="password"
                      id="profile-confirm"
                      className="form-control"
                      placeholder="Confirm password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <button type="submit" className="btn_1 auth_btn" disabled={passwordLoading}>
                    {passwordLoading ? 'Saving...' : 'Change Password'}
                  </button>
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
