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
  const [profileForm, setProfileForm] = useState({ firstname: '', lastname: '', email: '' });
  const [passwordForm, setPasswordForm] = useState({ password: '', confirmPassword: '' });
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
      setProfileForm({
        firstname: user.firstname || '',
        lastname: user.lastname || '',
        email: user.email || '',
      });
    }
  }, [user]);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    if (!user?._id) return;
    setProfileLoading(true);
    setProfileError(null);
    setProfileSuccess(null);
    try {
      await axios.patch(
        `${API}/user/update/${user._id}`,
        {
          firstname: profileForm.firstname.trim(),
          lastname: profileForm.lastname.trim(),
          email: profileForm.email.trim(),
        },
        { withCredentials: true }
      );
      await refetch();
      setProfileSuccess('Profil mis à jour avec succès.');
    } catch (err) {
      setProfileError(err.response?.data?.message || 'Erreur lors de la mise à jour du profil.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (!user?._id) return;
    if (passwordForm.password !== passwordForm.confirmPassword) {
      setPasswordError('Les mots de passe ne correspondent pas.');
      return;
    }
    if (passwordForm.password.length < 6) {
      setPasswordError('Le mot de passe doit contenir au moins 6 caractères.');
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
      setPasswordSuccess('Mot de passe modifié avec succès.');
    } catch (err) {
      setPasswordError(err.response?.data?.message || 'Erreur lors du changement de mot de passe.');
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
              <h2 className="auth_title">Mon profil</h2>
              <p className="auth_subtitle">Modifiez vos informations personnelles</p>

              {/* Formulaire profil */}
              <div className="auth_card profile_card">
                <h3 className="profile_section_title">Informations personnelles</h3>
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
                    <label htmlFor="profile-firstname">Prénom</label>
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
                    <label htmlFor="profile-lastname">Nom</label>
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
                  <button type="submit" className="btn_1 auth_btn" disabled={profileLoading}>
                    {profileLoading ? 'Enregistrement...' : 'Enregistrer le profil'}
                  </button>
                </form>
              </div>

              {/* Formulaire mot de passe */}
              <div className="auth_card profile_card mt-4">
                <h3 className="profile_section_title">Changer le mot de passe</h3>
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
                    <label htmlFor="profile-password">Nouveau mot de passe</label>
                    <input
                      type="password"
                      id="profile-password"
                      className="form-control"
                      placeholder="Minimum 6 caractères"
                      value={passwordForm.password}
                      onChange={(e) => setPasswordForm((f) => ({ ...f, password: e.target.value }))}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="profile-confirm">Confirmer le mot de passe</label>
                    <input
                      type="password"
                      id="profile-confirm"
                      className="form-control"
                      placeholder="Confirmer le mot de passe"
                      value={passwordForm.confirmPassword}
                      onChange={(e) => setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))}
                      required
                    />
                  </div>
                  <button type="submit" className="btn_1 auth_btn" disabled={passwordLoading}>
                    {passwordLoading ? 'Enregistrement...' : 'Changer le mot de passe'}
                  </button>
                </form>
              </div>

              <p className="auth_footer_text mt-4">
                <Link to="/">Retour à l'accueil</Link>
              </p>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
