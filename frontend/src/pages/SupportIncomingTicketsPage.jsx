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

export default function SupportIncomingTicketsPage() {
  const { user, loading } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [error, setError] = useState(null);
  const [loadingTickets, setLoadingTickets] = useState(true);

  const isAdmin = user?.role === 'ADMIN';

  const fetchTickets = async () => {
    setLoadingTickets(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/support/tickets/incoming`, { withCredentials: true });
      setTickets(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load incoming tickets');
      setTickets([]);
    } finally {
      setLoadingTickets(false);
    }
  };

  useEffect(() => {
    if (isAdmin) fetchTickets();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const rows = useMemo(() => (Array.isArray(tickets) ? tickets : []), [tickets]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/support" replace />;

  const claim = async (ticketId) => {
    try {
      await axios.patch(`${API}/support/tickets/${ticketId}/claim`, {}, { withCredentials: true });
      await fetchTickets();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to claim');
    }
  };

  const release = async (ticketId) => {
    try {
      await axios.patch(`${API}/support/tickets/${ticketId}/release`, {}, { withCredentials: true });
      await fetchTickets();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to release');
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
                <h2>Incoming Tickets</h2>
                <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                  <p>
                    <Link to="/">Home</Link> <span aria-hidden="true">//</span>{' '}
                    <Link to="/support">Support</Link> <span aria-hidden="true">//</span> Incoming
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
            <div className="col-lg-11">
              <div className="card" style={{ background: 'rgba(16,18,38,0.92)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h4 className="text-white mb-0">Tickets created by users</h4>
                    <Link to="/support" className="btn_2">Support</Link>
                  </div>

                  {error && <div className="alert alert-danger">{error}</div>}

                  {loadingTickets ? (
                    <div className="text-muted">Loading...</div>
                  ) : rows.length === 0 ? (
                    <div className="text-muted">No incoming tickets.</div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-dark table-hover" style={{ background: 'transparent' }}>
                        <thead>
                          <tr>
                            <th>Subject</th>
                            <th>User</th>
                            <th>Status</th>
                            <th>Assigned</th>
                            <th>Updated</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((t) => {
                            const assignedToMe = t.assignedAdminId && String(t.assignedAdminId) === String(user?._id || user?.id || user?.sub);
                            return (
                              <tr key={t._id}>
                                <td className="text-white">{t.subject}</td>
                                <td>{t.createdByName || t.contactEmail}</td>
                                <td>{t.status}</td>
                                <td>{t.assignedAdminName || '—'}</td>
                                <td>{fmt(t.updatedAt || t.createdAt)}</td>
                                <td className="text-end" style={{ whiteSpace: 'nowrap' }}>
                                  {!t.assignedAdminId ? (
                                    <button className="btn btn-sm btn-primary me-2" onClick={() => claim(t._id)}>Claim</button>
                                  ) : assignedToMe ? (
                                    <button className="btn btn-sm btn-outline-light me-2" onClick={() => release(t._id)}>Release</button>
                                  ) : null}
                                  <Link to={`/support/tickets/${t._id}`} className="btn btn-sm btn-success">Open</Link>
                                </td>
                              </tr>
                            );
                          })}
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
