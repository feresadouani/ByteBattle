import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function SignUpPage() {
  const navigate = useNavigate();
  const { refetch } = useAuth();
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(
        "http://localhost:3000/auth/register",
        {
          email: e.target.email.value,
          password: e.target.password.value,
          firstname: e.target.firstname.value,
          lastname: e.target.lastname.value
        },
        { withCredentials: true }
      );
      await refetch();
      navigate("/");
    } catch (err) {
      console.error(err);
      const errorMsg = err.response?.data?.message || err.message || 'Une erreur inconnue est survenue';
      setError(errorMsg);
      // Temporary: Alert the error so the user can tell us what it is
      alert(`Debug Error: ${JSON.stringify(err.response?.data || err.message)}`);
    }
  };

  const checkPasswordMatch = (e) => {
    const password = e.target.password.value;
    const confirmPassword = e.target.confirmPassword.value;
    if (password !== confirmPassword) {
      e.target.confirmPassword.setCustomValidity("Passwords do not match");
    } else {
      e.target.confirmPassword.setCustomValidity("");
    }
  }
  return (
    <div className="body_bg">
      <Header />
      <section className="auth_section">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-5 col-md-7">
              <div className="auth_card">
                <h2 className="auth_title">Inscription</h2>
                <p className="auth_subtitle">Créez votre compte</p>
                {error && <div className="alert alert-danger">{error}</div>}
                <form className="form-contact auth_form" onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label htmlFor="signup-firstname">First Name</label>
                    <input
                      type="text"
                      id="signup-firstname"
                      className="form-control"
                      placeholder="Votre prénom"
                      name="firstname"
                      autoComplete="given-name"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-lastname">Last Name</label>
                    <input
                      type="text"
                      id="signup-lastname"
                      className="form-control"
                      placeholder="Votre nom"
                      name="lastname"
                      autoComplete="family-name"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-email">Email</label>
                    <input
                      type="email"
                      id="signup-email"
                      className="form-control"
                      placeholder="votre@email.com"
                      name="email"
                      autoComplete="email"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-password">Mot de passe</label>
                    <input
                      type="password"
                      id="signup-password"
                      className="form-control"
                      placeholder="Mot de passe"
                      name="password"
                      autoComplete="new-password"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-confirm">Confirmer le mot de passe</label>
                    <input
                      type="password"
                      id="signup-confirm"
                      className="form-control"
                      placeholder="Confirmer le mot de passe"
                      name="confirmPassword"
                      autoComplete="new-password"
                    />
                  </div>
                  <button type="submit" className="btn_1 auth_btn">
                    S'inscrire
                  </button>
                </form>
                <p className="auth_footer_text">
                  Déjà un compte ? <Link to="/login">Se connecter</Link>
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}
