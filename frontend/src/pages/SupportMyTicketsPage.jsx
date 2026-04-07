import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

const API = API_BASE_URL;

const fmt = (iso) => {
  if (!iso) return '';
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
};

export default function SupportMyTicketsPage() {
  const { user, loading } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState(null);
  const [loadingTickets, setLoadingTickets] = useState(true);

  useEffect(() => {
    const fetchTickets = async () => {
      setLoadingTickets(true);
      setError(null);
      try {
        const { data } = await axios.get(`${API}/support/tickets/my`, { withCredentials: true });
        setTickets(Array.isArray(data) ? data : []);
      } catch (err) {
        setError(err.response?.data?.message || 'Unable to load tickets');
        setTickets([]);
      } finally {
        setLoadingTickets(false);
      }
    };
    if (user) fetchTickets();
  }, [user]);

  const rows = useMemo(() => (Array.isArray(tickets) ? tickets : []), [tickets]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  return (
    <div className="body_bg">
      <Header />

      <section className="breadcrumb_part loc-page-hero">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="breadcrumb_iner">
                <h2>My Tickets</h2>
                <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                  <p>
                    <Link to="/">Home</Link> <span aria-hidden="true">//</span>{' '}
                    <Link to="/support">Support</Link> <span aria-hidden="true">//</span> My Tickets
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
            <div className="col-lg-10">
              <div className="card" style={{ background: 'rgba(16,18,38,0.92)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h4 className="text-white mb-0">Your support conversations</h4>
                    <Link to="/support/new" className="btn_1" style={{ padding: '10px 18px' }}>Create Ticket</Link>
                  </div>

                  {error && <div className="alert alert-danger">{error}</div>}

                  {loadingTickets ? (
                    <div className="text-muted">Loading...</div>
                  ) : rows.length === 0 ? (
                    <div className="text-muted">No tickets yet.</div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-dark table-hover" style={{ background: 'transparent' }}>
                        <thead>
                          <tr>
                            <th>Subject</th>
                            <th>Status</th>
                            <th>Assigned</th>
                            <th>Updated</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((t) => (
                            <tr key={t._id}>
                              <td className="text-white">{t.subject}</td>
                              <td>{t.status}</td>
                              <td>{t.assignedAdminName || '—'}</td>
                              <td>{fmt(t.updatedAt || t.createdAt)}</td>
                              <td className="text-end">
                                <Link to={`/support/tickets/${t._id}`} className="btn btn-sm btn-primary">View</Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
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
