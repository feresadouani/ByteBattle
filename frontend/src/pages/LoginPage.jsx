import { Link, useNavigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function LoginPage() {
  const navigate = useNavigate();
  const { refetch } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(
        "http://localhost:3000/auth/login",
        {
          email: e.target.email.value,
          password: e.target.password.value
        },
        { withCredentials: true }
      );
      await refetch();
      const { data } = await axios.get("http://localhost:3000/auth/me", { withCredentials: true });
      if (data?.role === "ADMIN") navigate("/dashboard");
      else navigate("/");
    } catch (err) {
      console.log(err);
    }
  };

  return (
    <div className="body_bg">
      <Header />
      <section className="auth_section">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-5 col-md-7">
              <div className="auth_card">
                <h2 className="auth_title">Connexion</h2>
                <p className="auth_subtitle">Connectez-vous à votre compte</p>
                <form className="form-contact auth_form" onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label htmlFor="login-email">Email</label>
                    <input
                      type="text"
                      id="login-email"
                      className="form-control"
                      placeholder="Email ou pseudo"
                      name="email"
                      autoComplete="username"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="login-password">Mot de passe</label>
                    <input
                      type="password"
                      id="login-password"
                      className="form-control"
                      placeholder="Mot de passe"
                      name="password"
                      autoComplete="current-password"
                    />
                  </div>
                  <button type="submit" className="btn_1 auth_btn">
                    Se connecter
                  </button>
                </form>
                <p className="auth_footer_text">
                  Pas encore de compte ? <Link to="/signup">S'inscrire</Link>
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
