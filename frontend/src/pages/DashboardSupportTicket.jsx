import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import './DashboardUsers.css';

import { API_BASE_URL, DEFAULT_AVATAR_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';

const API = API_BASE_URL;

const fmt = (iso) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'medium' });
  } catch {
    return iso;
  }
};

const resolveAvatarUrl = (maybeUrl) => {
  if (!maybeUrl) return DEFAULT_AVATAR_URL;
  if (typeof maybeUrl !== 'string') return DEFAULT_AVATAR_URL;
  if (/^https?:\/\//i.test(maybeUrl)) return maybeUrl;
  if (maybeUrl.startsWith('/')) return `${API_BASE_URL}${maybeUrl}`;
  return `${API_BASE_URL}/${maybeUrl}`;
};

const toDisplayText = (value) => {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

export default function DashboardSupportTicket() {
  const { id } = useParams();
  const { user } = useAuth();

  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [retriaging, setRetriaging] = useState(false);
  const threadRef = useRef(null);
  const shouldScrollRef = useRef(false);
  const socketRef = useRef(null);

  const myId = String(user?._id || '');

  const fetchTicket = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/support/tickets/${id}`, { withCredentials: true });
      setTicket(data);
      shouldScrollRef.current = true;
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load ticket');
      setTicket(null);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchTicket(true);
  }, [fetchTicket]);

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
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  useEffect(() => {
    if (!shouldScrollRef.current) return;
    shouldScrollRef.current = false;
    const el = threadRef.current;
    if (!el) return;
    requestAnimationFrame(() => {
      el.scrollTop = el.scrollHeight;
    });
  }, [ticket?._id, ticket?.messages?.length, loading]);

  const messages = useMemo(() => (Array.isArray(ticket?.messages) ? ticket.messages : []), [ticket]);

  const claimed = !!ticket?.assignedAdminId;
  const claimedByMe = claimed && String(ticket.assignedAdminId) === myId;
  const isClosed = ticket?.status === 'CLOSED';
  const canReply = !isClosed && (!claimed || claimedByMe);
  const isAdmin = String(user?.role) === 'ADMIN';

  const claim = async () => {
    try {
      await axios.patch(`${API}/support/tickets/${id}/claim`, {}, { withCredentials: true });
      await fetchTicket(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to claim');
    }
  };

  const release = async () => {
    try {
      await axios.patch(`${API}/support/tickets/${id}/release`, {}, { withCredentials: true });
      await fetchTicket(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to release');
    }
  };

  const send = async (e) => {
    e.preventDefault();
    if (!canReply) return;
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
      shouldScrollRef.current = true;
      await fetchTicket(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const closeTicket = async () => {
    try {
      await axios.patch(`${API}/support/tickets/${id}/close`, {}, { withCredentials: true });
      await fetchTicket(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to close ticket');
    }
  };

  const reopenTicket = async () => {
    try {
      await axios.patch(`${API}/support/tickets/${id}/reopen`, {}, { withCredentials: true });
      await fetchTicket(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reopen ticket');
    }
  };

  const retriage = async () => {
    setRetriaging(true);
    try {
      const { data } = await axios.post(`${API}/support/tickets/${id}/retriage`, {}, { withCredentials: true });
      setTicket(data);
    } catch (err) {
      setError(err.response?.data?.message || 'Re-triage failed');
    } finally {
      setRetriaging(false);
    }
  };

  const triageCategoryMeta = (category) => {
    switch (category) {
      case 'Bug':             return { icon: '🐛', color: '#dc3545', bg: 'rgba(220,53,69,0.1)',   label: 'Bug' };
      case 'Feature Request': return { icon: '✨', color: '#0d6efd', bg: 'rgba(13,110,253,0.1)', label: 'Feature Request' };
      case 'Question':        return { icon: '❓', color: '#fd7e14', bg: 'rgba(253,126,20,0.1)',  label: 'Question' };
      default:                return { icon: '⚙️', color: '#6c757d', bg: 'rgba(108,117,125,0.1)',label: 'Other' };
    }
  };

  return (
    <div className="content-page" role="region" aria-label="Support ticket">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h1 className="page-main-title m-0 fs-4">Support Ticket</h1>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard/support">Support</Link></li>
              <li className="breadcrumb-item active">Ticket</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="card">
              <div className="card-header border-light d-flex justify-content-between align-items-start flex-wrap gap-2">
                <div>
                  <h4 className="card-title mb-1">{ticket?.subject || 'Ticket'}</h4>
                  {ticket && (
                    <div className="text-muted">
                      Status:{' '}
                      <span className={`badge ${isClosed ? 'bg-secondary' : ticket.status === 'IN_PROGRESS' ? 'bg-warning text-dark' : 'bg-success'}`}>
                        {ticket.status}
                      </span>
                      &nbsp;•&nbsp; Updated: {fmt(ticket.updatedAt || ticket.createdAt)}
                      {ticket.createdByName ? <> &nbsp;•&nbsp; User: <span className="fw-semibold">{ticket.createdByName}</span></> : null}
                      {ticket.assignedAdminName ? <> &nbsp;•&nbsp; Assigned: <span className="fw-semibold">{ticket.assignedAdminName}</span></> : null}
                    </div>
                  )}
                </div>
                <div className="d-flex gap-2">
                  <Link to="/dashboard/support" className="btn btn-sm btn-outline-secondary">Back</Link>
                  {!claimed ? (
                    <button className="btn btn-sm btn-primary" onClick={claim}>Claim</button>
                  ) : claimedByMe ? (
                    <button className="btn btn-sm btn-outline-secondary" onClick={release}>Release</button>
                  ) : (
                    <span className="text-muted">Claimed by {ticket?.assignedAdminName || 'another admin'}</span>
                  )}

                  {ticket ? (
                    isClosed ? (
                      <button className="btn btn-sm btn-success" onClick={reopenTicket} disabled={claimed && !claimedByMe}>Reopen</button>
                    ) : (
                      <button className="btn btn-sm btn-danger" onClick={closeTicket} disabled={claimed && !claimedByMe}>Close</button>
                    )
                  ) : null}
                </div>
              </div>

              <div className="card-body">
                {error && <div className="alert alert-danger">{error}</div>}

                {loading ? (
                  <div className="text-muted">Loading...</div>
                ) : !ticket ? (
                  <div className="text-muted">Ticket not found.</div>
                ) : (
                  <>
                    <div
                      ref={threadRef}
                      className="border rounded p-3 bg-body-secondary"
                      style={{ maxHeight: 460, overflowY: 'auto' }}
                    >
                      {messages.length === 0 ? (
                        <div className="text-muted">No messages.</div>
                      ) : (
                        messages.map((m, idx) => {
                          const mine = String(m.senderId) === myId;
                          const senderLabel = m.senderName || (m.senderRole === 'ADMIN' ? 'Admin' : 'User');
                          const msgText = toDisplayText(m?.message ?? m?.text ?? m?.content);
                          return (
                            <div key={idx} className="d-flex" style={{ justifyContent: mine ? 'flex-end' : 'flex-start', marginBottom: 12 }}>
                              <div className="d-flex" style={{ gap: 10, flexDirection: mine ? 'row-reverse' : 'row', maxWidth: 860, width: '100%' }}>
                                <img
                                  src={resolveAvatarUrl(m.senderAvatarUrl)}
                                  alt="avatar"
                                  className="rounded-circle"
                                  style={{ width: 34, height: 34, objectFit: 'cover' }}
                                  onError={(e) => { e.currentTarget.src = DEFAULT_AVATAR_URL; }}
                                />
                                <div style={{ flex: 1 }}>
                                  <div className="text-muted" style={{ fontSize: 12, display: 'flex', justifyContent: mine ? 'flex-end' : 'flex-start', gap: 8 }}>
                                    <span>{senderLabel}</span>
                                    <span>•</span>
                                    <span>{fmt(m.createdAt)}</span>
                                  </div>
                                  <div
                                    className={`border rounded-3 p-2 ${mine ? 'bg-primary-subtle' : 'bg-body-tertiary'}`}
                                    style={{ whiteSpace: 'pre-wrap' }}
                                  >
                                    {msgText || <span className="text-muted">(empty)</span>}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <form onSubmit={send} className="mt-3">
                      <div className="mb-2">
                        <textarea
                          className="form-control"
                          rows={4}
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder={
                            isClosed
                              ? 'Ticket is closed. Reopen to continue.'
                              : claimed && !claimedByMe
                                ? 'Ticket is claimed by another admin.'
                                : 'Write a reply...'
                          }
                          disabled={sending || !canReply}
                        />
                      </div>

                      {/* ── AI Triage Panel (admin only) ── */}
                      {isAdmin && (
                        <div
                          style={{
                            border: '1px solid rgba(99,102,241,0.3)',
                            borderRadius: 12,
                            background: 'linear-gradient(135deg, rgba(99,102,241,0.06) 0%, rgba(139,92,246,0.06) 100%)',
                            padding: '14px 16px',
                            marginBottom: 14,
                          }}
                        >
                          {/* Header row */}
                          <div className="d-flex align-items-center justify-content-between flex-wrap gap-2 mb-2">
                            <div className="d-flex align-items-center gap-2">
                              <span style={{ fontSize: 15, fontWeight: 700, color: '#7c3aed' }}>🤖 AI Triage</span>
                              {ticket.triageCategory ? (() => {
                                const meta = triageCategoryMeta(ticket.triageCategory);
                                return (
                                  <span
                                    style={{
                                      display: 'inline-flex', alignItems: 'center', gap: 5,
                                      padding: '2px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                                      color: meta.color, background: meta.bg, border: `1px solid ${meta.color}`,
                                    }}
                                  >
                                    {meta.icon} {meta.label}
                                  </span>
                                );
                              })() : (
                                <span className="text-muted" style={{ fontSize: 12 }}>Analyzing…</span>
                              )}
                            </div>
                            <button
                              type="button"
                              className="btn btn-sm"
                              style={{
                                fontSize: 12, padding: '3px 12px',
                                border: '1px solid rgba(99,102,241,0.4)',
                                color: '#7c3aed', background: 'transparent',
                                borderRadius: 8,
                              }}
                              onClick={retriage}
                              disabled={retriaging}
                            >
                              {retriaging ? (
                                <><span className="spinner-border spinner-border-sm me-1" role="status" /> Re-analyzing…</>
                              ) : '↻ Re-triage'}
                            </button>
                          </div>

                          {/* Suggested reply */}
                          {ticket.triageSuggestedReply ? (
                            <>
                              <div
                                style={{
                                  fontSize: 13, color: 'var(--bs-body-color, #212529)',
                                  background: 'var(--bs-body-bg, #fff)',
                                  border: '1px solid rgba(99,102,241,0.2)',
                                  borderRadius: 8, padding: '10px 12px',
                                  whiteSpace: 'pre-wrap', lineHeight: 1.55,
                                  marginBottom: 8,
                                }}
                              >
                                {ticket.triageSuggestedReply}
                              </div>
                              <button
                                type="button"
                                className="btn btn-sm"
                                style={{
                                  fontSize: 12, padding: '4px 14px',
                                  background: 'linear-gradient(135deg,#7c3aed,#4f46e5)',
                                  color: '#fff', border: 'none', borderRadius: 8,
                                }}
                                onClick={() => setMessage(ticket.triageSuggestedReply)}
                                disabled={!canReply}
                              >
                                📋 Use this reply
                              </button>
                            </>
                          ) : (
                            <div className="text-muted" style={{ fontSize: 12 }}>
                              {retriaging ? 'Generating suggested reply…' : 'Suggested reply will appear here once analysis is complete.'}
                            </div>
                          )}
                        </div>
                      )}

                      <button className="btn btn-primary" type="submit" disabled={sending || !canReply}>
                        {sending ? 'Sending...' : 'Send'}
                      </button>
                    </form>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
