import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import './Support.css';

const API = API_BASE_URL;

export default function SupportCreateTicketPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const initialEmail = useMemo(() => user?.email || '', [user]);

  const [subject, setSubject] = useState('');
  const [contactEmail, setContactEmail] = useState(initialEmail);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (loading) return null;

  const submit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { data } = await axios.post(
        `${API}/support/tickets`,
        { subject: subject.trim(), contactEmail: contactEmail.trim(), message: message.trim() },
        { withCredentials: true },
      );
      navigate(`/support/tickets/${data._id}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create ticket');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="body_bg">
      <Header />

      <section className="breadcrumb_part loc-page-hero">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="breadcrumb_iner">
                <h2>Create Ticket</h2>
                <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                  <p>
                    <Link to="/">Home</Link> <span aria-hidden="true">//</span>{' '}
                    <Link to="/support">Support</Link> <span aria-hidden="true">//</span> Create
                  </p>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section_padding">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="card support-card">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h4 className="text-white mb-0">New support ticket</h4>
                    <Link to="/support/my" className="text-muted">View my tickets</Link>
                  </div>

                  {error && <div className="alert alert-danger">{error}</div>}

                  <form onSubmit={submit}>
                    <div className="form-group">
                      <label className="text-white">Email</label>
                      <input
                        className="form-control support-input"
                        type="email"
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="text-white">Subject</label>
                      <input
                        className="form-control support-input"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        placeholder="Describe your issue"
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label className="text-white">What happened?</label>
                      <textarea
                        className="form-control support-input"
                        rows={8}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Tell us what you need help with..."
                        required
                      />
                    </div>

                    <div className="support-form-actions">
                      <button className="btn_1 support-form-btn support-form-btn-primary" type="submit" disabled={submitting}>
                        {submitting ? 'Submitting...' : 'Submit Ticket'}
                      </button>
                      <Link to="/support" className="btn_2 support-form-btn support-form-btn-secondary">Back</Link>
                    </div>
                  </form>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
