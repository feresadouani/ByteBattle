import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import Header from '../components/Header';
import Footer from '../components/Footer';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { API_BASE_URL } from '../config/api';
import './Auth.css';

export default function SignUpPage() {
  const navigate = useNavigate();
  const { refetch } = useAuth();
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(
        `${API_BASE_URL}/auth/register`,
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
      // Temporary: Alert the error so the user can tell us what it is
      alert(`Debug Error: ${JSON.stringify(err.response?.data || err.message)}`);
      // Temporary: Alert the error so the user can tell us what it is
      alert(`Debug Error: ${JSON.stringify(err.response?.data || err.message)}`);
      console.error(err);
      const errorMsg = err.response?.data?.message || err.message || 'An unknown error occurred';
      setError(errorMsg);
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
                <h2 className="auth_title">Sign Up</h2>
                <p className="auth_subtitle">Create your account</p>
                {error && <div className="alert alert-danger" style={{ borderRadius: '10px', padding: '12px 16px' }}>{error}</div>}
                <form className="form-contact auth_form" onSubmit={handleSubmit}>
                  <div className="form-group">
                    <label htmlFor="signup-firstname">First Name</label>
                    <input
                      type="text"
                      id="signup-firstname"
                      className="form-control"
                      placeholder="Your first name"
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
                      placeholder="Your last name"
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
                      placeholder="your@email.com"
                      name="email"
                      autoComplete="email"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-password">Password</label>
                    <input
                      type="password"
                      id="signup-password"
                      className="form-control"
                      placeholder="Password"
                      name="password"
                      autoComplete="new-password"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="signup-confirm">Confirm Password</label>
                    <input
                      type="password"
                      id="signup-confirm"
                      className="form-control"
                      placeholder="Confirm password"
                      name="confirmPassword"
                      autoComplete="new-password"
                    />
                  </div>
                  <button type="submit" className="btn_1 auth_btn">
                    Sign Up
                  </button>
                </form>
                <p className="auth_footer_text">
                  Already have an account? <Link to="/login">Sign In</Link>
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
