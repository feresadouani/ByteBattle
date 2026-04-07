import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL, DEFAULT_AVATAR_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import './Support.css';

const API = API_BASE_URL;

const fmt = (iso) => {
  if (!iso) return '';
  try { return new Date(iso).toLocaleString(); } catch { return iso; }
};

const resolveAvatarUrl = (maybeUrl) => {
  if (!maybeUrl) return DEFAULT_AVATAR_URL;
  if (typeof maybeUrl !== 'string') return DEFAULT_AVATAR_URL;
  if (/^https?:\/\//i.test(maybeUrl)) return maybeUrl;
  if (maybeUrl.startsWith('/')) return `${API_BASE_URL}${maybeUrl}`;
  return `${API_BASE_URL}/${maybeUrl}`;
};

export default function SupportTicketPage() {
  const { id } = useParams();
  const { user, loading } = useAuth();
  const [ticket, setTicket] = useState(null);
  const [error, setError] = useState(null);
  const [loadingTicket, setLoadingTicket] = useState(true);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const threadRef = useRef(null);
  const shouldScrollRef = useRef(false);
  const socketRef = useRef(null);

  const isAdmin = user?.role === 'ADMIN';

  const fetchTicket = async () => {
    setLoadingTicket(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/support/tickets/${id}`, { withCredentials: true });
      setTicket(data);
      shouldScrollRef.current = true;
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load ticket');
      setTicket(null);
    } finally {
      setLoadingTicket(false);
    }
  };

  useEffect(() => {
    if (user) fetchTicket();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, user]);

  useEffect(() => {
    if (!user) return;
    try {
      const socket = io(`${API_BASE_URL}/support`, {
        withCredentials: true,
        transports: ['websocket'],
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        socket.emit('support:join_ticket', { ticketId: id });
      });

      socket.on('connect_error', (err) => {
        // eslint-disable-next-line no-console
        console.warn('[SupportSocket] connect_error', err?.message || err);
      });

      socket.on('disconnect', (reason) => {
        // eslint-disable-next-line no-console
        console.warn('[SupportSocket] disconnected', reason);
      });

      socket.on('support:ticket_updated', (payload) => {
        const payloadId = String(payload?._id || '');
        if (payloadId && payloadId === String(id)) {
          setTicket(payload);
          shouldScrollRef.current = true;
        }
      });

      return () => {
        try {
          socket.emit('support:leave_ticket', { ticketId: id });
        } catch {
          // ignore
        }
        socket.disconnect();
        socketRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, [id, user]);

  useEffect(() => {
    if (!shouldScrollRef.current) return;
    shouldScrollRef.current = false;
    const el = threadRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [ticket?._id, ticket?.messages?.length, loadingTicket]);

  const messages = useMemo(() => (Array.isArray(ticket?.messages) ? ticket.messages : []), [ticket]);

  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;

  const send = async (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSending(true);
    setError(null);
    try {
      await axios.post(
        `${API}/support/tickets/${id}/messages`,
        { message: message.trim() },
        { withCredentials: true },
      );
      setMessage('');
      await fetchTicket();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const closeTicket = async () => {
    try {
      await axios.patch(`${API}/support/tickets/${id}/close`, {}, { withCredentials: true });
      await fetchTicket();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to close ticket');
    }
  };

  const reopenTicket = async () => {
    try {
      await axios.patch(`${API}/support/tickets/${id}/reopen`, {}, { withCredentials: true });
      await fetchTicket();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reopen ticket');
    }
  };

  const claim = async () => {
    try {
      await axios.patch(`${API}/support/tickets/${id}/claim`, {}, { withCredentials: true });
      await fetchTicket();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to claim');
    }
  };

  const release = async () => {
    try {
      await axios.patch(`${API}/support/tickets/${id}/release`, {}, { withCredentials: true });
      await fetchTicket();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to release');
    }
  };

  const claimedByMe = isAdmin && ticket?.assignedAdminId && String(ticket.assignedAdminId) === String(user?._id || user?.id || user?.sub);
  const isClosed = ticket?.status === 'CLOSED';

  return (
    <div className="body_bg">
      <Header />

      <section className="breadcrumb_part loc-page-hero">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="breadcrumb_iner">
                <h2>Ticket</h2>
                <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                  <p>
                    <Link to="/">Home</Link> <span aria-hidden="true">//</span>{' '}
                    <Link to="/support">Support</Link> <span aria-hidden="true">//</span> Ticket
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
              <div className="card support-card">
                <div className="card-body">
                  <div className="d-flex justify-content-between align-items-start gap-2 flex-wrap mb-3">
                    <div>
                      <h4 className="text-white mb-1">{ticket?.subject || 'Support ticket'}</h4>
                      {ticket && (
                        <div className="text-muted" style={{ fontSize: '0.9rem' }}>
                          Status: <span className="text-white">{ticket.status}</span> {isClosed ? <span className="ms-2 support-closed-pill">Closed</span> : null} &nbsp;•&nbsp; Created: {fmt(ticket.createdAt)}
                          {ticket.assignedAdminName ? <> &nbsp;•&nbsp; Assigned: <span className="text-white">{ticket.assignedAdminName}</span></> : null}
                        </div>
                      )}
                    </div>
                    <div className="d-flex gap-2">
                      <Link to="/support/my" className="btn btn-sm btn-outline-light">My Tickets</Link>
                      {isAdmin && (
                        <Link to="/support/incoming" className="btn btn-sm btn-outline-light">Incoming</Link>
                      )}
                    </div>
                  </div>

                  {error && <div className="alert alert-danger">{error}</div>}

                  {loadingTicket ? (
                    <div className="text-muted">Loading...</div>
                  ) : !ticket ? (
                    <div className="text-muted">Ticket not found.</div>
                  ) : (
                    <>
                      <div className="support-actions mb-3">
                        {isAdmin ? (
                          !ticket.assignedAdminId ? (
                            <button className="btn btn-sm btn-primary" onClick={claim}>Claim</button>
                          ) : claimedByMe ? (
                            <button className="btn btn-sm btn-outline-light" onClick={release}>Release</button>
                          ) : (
                            <span className="text-muted">Claimed by {ticket.assignedAdminName || 'another admin'}</span>
                          )
                        ) : null}

                        {isAdmin ? (
                          ticket.status === 'CLOSED' ? (
                            <button className="btn btn-sm btn-success" onClick={reopenTicket}>Reopen</button>
                          ) : (
                            <button className="btn btn-sm btn-danger" onClick={closeTicket}>Close</button>
                          )
                        ) : null}
                      </div>

                      <div ref={threadRef} className="support-thread">
                        {messages.map((m, idx) => {
                          const mine = String(m.senderId) === String(user?._id || user?.id || user?.sub);
                          const align = mine ? 'justify-content-end' : 'justify-content-start';
                          return (
                            <div key={idx} className={`d-flex ${align} support-msg-row`}>
                              <div style={{ maxWidth: 720, width: '100%' }}>
                                <div className="d-flex align-items-center" style={{ gap: 10, flexDirection: mine ? 'row-reverse' : 'row' }}>
                                  <img
                                    src={resolveAvatarUrl(m.senderAvatarUrl)}
                                    alt="avatar"
                                    width={34}
                                    height={34}
                                    style={{ width: 34, height: 34, borderRadius: '50%', objectFit: 'cover' }}
                                    onError={(e) => { e.currentTarget.src = DEFAULT_AVATAR_URL; }}
                                  />
                                  <div style={{ flex: 1 }}>
                                    <div className="support-msg-meta" style={{ display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', gap: 8 }}>
                                      <span>{m.senderRole === 'ADMIN' ? 'Admin' : 'You'}</span>
                                      <span>•</span>
                                      <span>{fmt(m.createdAt)}</span>
                                    </div>
                                    <div className={`support-bubble ${mine ? 'mine' : 'theirs'}`}>
                                      {m.message}
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      <form onSubmit={send} className="mt-3">
                        <div className="support-send-row">
                          <textarea
                            className="form-control support-input"
                            rows={4}
                            value={message}
                            onChange={(e) => setMessage(e.target.value)}
                            placeholder={isClosed ? 'Ticket is closed. Reopen to continue.' : 'Write a reply...'}
                            disabled={sending || isClosed}
                          />
                          <button className="btn_1" type="submit" disabled={sending || isClosed}>
                            {sending ? 'Sending...' : 'Send'}
                          </button>
                        </div>
                      </form>
                    </>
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
