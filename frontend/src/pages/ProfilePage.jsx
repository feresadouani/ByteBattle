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
  const [passwordForm, setPasswordForm] = useState({
    email: '',
    verificationCode: '',
    newPassword: '',
    confirmPassword: '',
  });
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
      setProfileForm({
        firstname: user.firstname || '',
        lastname: user.lastname || '',
        email: user.email || '',
      });
      setPasswordForm(prev => ({
        ...prev,
        email: user.email || '',
      }));
    }
  }, [user]);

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

  const handleRequestVerificationCode = async (e) => {
    e.preventDefault();
    if (!passwordForm.email) {
      setPasswordError('Veuillez entrer votre adresse email.');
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
      setPasswordSuccess('Code de vérification envoyé à votre adresse email.');
      setVerificationSent(true);
      setPasswordStep(2);
      setVerificationCountdown(300); // 5 minutes countdown
    } catch (err) {
      setPasswordError(
        err.response?.data?.message || 'Erreur lors de l\'envoi du code de vérification.'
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
        setPasswordError('Veuillez entrer le code de vérification.');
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
        setPasswordSuccess('Code de vérification correct! Entrez votre nouveau mot de passe.');
        setPasswordStep(3);
        setPasswordError(null);
      } catch (err) {
        setPasswordError(err.response?.data?.message || 'Code de vérification invalide ou expiré.');
      } finally {
        setPasswordLoading(false);
      }
      return;
    }

    // Validate and change password in step 3
    if (passwordStep === 3) {
      if (passwordForm.newPassword !== passwordForm.confirmPassword) {
        setPasswordError('Les mots de passe ne correspondent pas.');
        return;
      }
      if (passwordForm.newPassword.length < 6) {
        setPasswordError('Le mot de passe doit contenir au moins 6 caractères.');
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
        setPasswordSuccess('Mot de passe modifié avec succès.');
        setTimeout(() => {
          setPasswordSuccess(null);
        }, 5000);
      } catch (err) {
        setPasswordError(err.response?.data?.message || 'Erreur lors du changement de mot de passe.');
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

              {/* Formulaire mot de passe - Nouvelle version avec vérification */}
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

                  {/* Step 1: Email */}
                  {passwordStep === 1 && (
                    <>
                      <div className="form-group">
                        <label htmlFor="password-email">Adresse email</label>
                        <input
                          type="email"
                          id="password-email"
                          className="form-control"
                          placeholder="Votre adresse email"
                          value={passwordForm.email}
                          onChange={(e) => setPasswordForm((f) => ({ ...f, email: e.target.value }))}
                          required
                        />
                        <small className="form-text text-muted d-block mt-2">
                          Un code de vérification sera envoyé à cet email.
                        </small>
                      </div>
                      <button
                        type="button"
                        className="btn_1 auth_btn"
                        disabled={passwordLoading}
                        onClick={handleRequestVerificationCode}
                      >
                        {passwordLoading ? 'Envoi...' : 'Envoyer le code de vérification'}
                      </button>
                    </>
                  )}

                  {/* Step 2: Verification Code */}
                  {passwordStep === 2 && (
                    <>
                      <div className="form-group">
                        <label htmlFor="password-code">Code de vérification</label>
                        <input
                          type="text"
                          id="password-code"
                          className="form-control"
                          placeholder="Ex: ABC123"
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
                          Veuillez entrer le code reçu par email. Le code expire dans 10 minutes.
                        </small>
                      </div>
                      <div className="form-group">
                        <button
                          type="submit"
                          className="btn_1 auth_btn"
                          disabled={passwordLoading}
                        >
                          {passwordLoading ? 'Vérification...' : 'Continuer'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-link"
                          onClick={handleBackToEmailStep}
                          style={{ marginLeft: '10px' }}
                        >
                          Retour
                        </button>
                      </div>
                      {verificationCountdown > 0 && (
                        <small className="form-text text-muted d-block">
                          Code expire dans: {Math.floor(verificationCountdown / 60)}:{String(verificationCountdown % 60).padStart(2, '0')}
                        </small>
                      )}
                    </>
                  )}

                  {/* Step 3: New Password */}
                  {passwordStep === 3 && (
                    <>
                      <div className="form-group">
                        <label htmlFor="password-new">Nouveau mot de passe</label>
                        <input
                          type="password"
                          id="password-new"
                          className="form-control"
                          placeholder="Minimum 6 caractères"
                          value={passwordForm.newPassword}
                          onChange={(e) =>
                            setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))
                          }
                          required
                        />
                      </div>
                      <div className="form-group">
                        <label htmlFor="password-confirm">Confirmer le mot de passe</label>
                        <input
                          type="password"
                          id="password-confirm"
                          className="form-control"
                          placeholder="Confirmer le mot de passe"
                          value={passwordForm.confirmPassword}
                          onChange={(e) =>
                            setPasswordForm((f) => ({ ...f, confirmPassword: e.target.value }))
                          }
                          required
                        />
                      </div>
                      <div className="form-group">
                        <button type="submit" className="btn_1 auth_btn" disabled={passwordLoading}>
                          {passwordLoading ? 'Enregistrement...' : 'Changer le mot de passe'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-link"
                          onClick={handleBackToCodeStep}
                          style={{ marginLeft: '10px' }}
                        >
                          Retour
                        </button>
                      </div>
                    </>
                  )}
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
