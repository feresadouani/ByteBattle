import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { io } from 'socket.io-client';
import './DashboardUsers.css';

import { API_BASE_URL } from '../config/api';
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

export default function DashboardSupport() {
  const { user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [incomingNotice, setIncomingNotice] = useState(null);
  const [search, setSearch] = useState('');
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);
  const socketRef = useRef(null);

  const myId = String(user?._id || '');

  const statusBadgeClass = (status) => {
    if (status === 'CLOSED') return 'bg-secondary';
    if (status === 'IN_PROGRESS') return 'bg-warning text-dark';
    return 'bg-success';
  };

  const fetchTickets = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const { data } = await axios.get(`${API}/support/tickets/incoming`, { withCredentials: true });
      setTickets(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load tickets');
      setTickets([]);
    } finally {
      if (showLoading) setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTickets(true);
  }, [fetchTickets]);

  useEffect(() => {
    if (!user) return;
    if (String(user?.role) !== 'ADMIN') return;

    try {
      const socket = io(`${API_BASE_URL}/support`, {
        withCredentials: true,
        transports: ['websocket'],
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        socket.emit('support:join_incoming');
      });

      socket.on('connect_error', (err) => {
        // eslint-disable-next-line no-console
        console.warn('[SupportSocket] connect_error', err?.message || err);
      });

      socket.on('disconnect', (reason) => {
        // eslint-disable-next-line no-console
        console.warn('[SupportSocket] disconnected', reason);
      });

      socket.on('support:new_ticket', (payload) => {
        const id = String(payload?._id || '');
        if (!id) return;

        setTickets((prev) => {
          const arr = Array.isArray(prev) ? prev : [];
          if (arr.some((t) => String(t?._id || '') === id)) return arr;
          return [payload, ...arr];
        });

        const subject = String(payload?.subject || 'New ticket');
        const from = String(payload?.createdByName || payload?.contactEmail || 'User');
        setIncomingNotice({
          id,
          subject,
          from,
        });
      });

      return () => {
        try {
          socket.emit('support:leave_incoming');
        } catch {
          // ignore
        }
        socket.disconnect();
        socketRef.current = null;
      };
    } catch {
      return undefined;
    }
  }, [user]);

  useEffect(() => {
    if (loading) return;
    const t = setTimeout(() => {
      if (window.runDashboardInit) window.runDashboardInit();
    }, 150);
    return () => clearTimeout(t);
  }, [loading]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return tickets;
    return tickets.filter((t) =>
      String(t.subject || '').toLowerCase().includes(q) ||
      String(t.createdByName || t.contactEmail || '').toLowerCase().includes(q) ||
      String(t.status || '').toLowerCase().includes(q) ||
      String(t.assignedAdminName || '').toLowerCase().includes(q)
    );
  }, [tickets, search]);

  const totalPages = Math.ceil(filtered.length / rowsPerPage) || 1;
  const start = (currentPage - 1) * rowsPerPage;
  const pageRows = filtered.slice(start, start + rowsPerPage);

  const claim = async (ticketId) => {
    try {
      await axios.patch(`${API}/support/tickets/${ticketId}/claim`, {}, { withCredentials: true });
      await fetchTickets(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to claim');
    }
  };

  const release = async (ticketId) => {
    try {
      await axios.patch(`${API}/support/tickets/${ticketId}/release`, {}, { withCredentials: true });
      await fetchTickets(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to release');
    }
  };

  return (
    <div className="content-page" role="region" aria-label="Support tickets">
      <div className="container-fluid">
        <div className="page-title-head d-flex align-items-center">
          <div className="flex-grow-1">
            <h1 className="page-main-title m-0 fs-4">Support</h1>
          </div>
          <div className="text-end">
            <ol className="breadcrumb m-0 py-0">
              <li className="breadcrumb-item"><Link to="/">League of Codes</Link></li>
              <li className="breadcrumb-item"><Link to="/dashboard">Dashboard</Link></li>
              <li className="breadcrumb-item active">Support</li>
            </ol>
          </div>
        </div>

        <div className="row">
          <div className="col-12">
            <div className="card">
              <div className="card-header border-light d-flex align-items-center justify-content-between flex-wrap gap-2">
                <h4 className="card-title mb-0">Tickets</h4>
                <div className="d-flex align-items-center gap-2">
                  <div className="app-search">
                    <input
                      type="text"
                      className="form-control"
                      placeholder="Search tickets..."
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setCurrentPage(1);
                      }}
                    />
                    <i className="ti ti-search app-search-icon text-muted" />
                  </div>
                  <select
                    className="form-select"
                    value={rowsPerPage}
                    onChange={(e) => {
                      setRowsPerPage(Number(e.target.value) || 10);
                      setCurrentPage(1);
                    }}
                    style={{ width: 140 }}
                  >
                    <option value={5}>5 rows</option>
                    <option value={10}>10 rows</option>
                    <option value={15}>15 rows</option>
                    <option value={20}>20 rows</option>
                  </select>
                </div>
              </div>

              <div className="card-body">
                {error && <div className="alert alert-danger">{error}</div>}
                {incomingNotice && (
                  <div className="alert alert-info d-flex align-items-center justify-content-between flex-wrap gap-2">
                    <div>
                      <span className="fw-semibold">New ticket</span> from{' '}
                      <span className="fw-semibold">{incomingNotice.from}</span>: {incomingNotice.subject}
                    </div>
                    <div className="d-flex gap-2">
                      <Link to={`/dashboard/support/${incomingNotice.id}`} className="btn btn-sm btn-primary">
                        Open
                      </Link>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        onClick={() => setIncomingNotice(null)}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                )}

                {loading ? (
                  <div className="text-muted">Loading...</div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-custom table-nowrap table-centered table-hover w-100 mb-0">
                      <thead>
                        <tr>
                          <th>Subject</th>
                          <th>User</th>
                          <th>Status</th>
                          <th>Assigned</th>
                          <th>Updated</th>
                          <th style={{ width: 220 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {pageRows.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="text-center text-muted py-4">
                              No tickets found
                            </td>
                          </tr>
                        ) : (
                          pageRows.map((t) => {
                            const assigned = !!t.assignedAdminId;
                            const assignedToMe = assigned && String(t.assignedAdminId) === myId;
                            return (
                              <tr key={t._id}>
                                <td className="fw-semibold">{t.subject}</td>
                                <td>{t.createdByName || t.contactEmail || '—'}</td>
                                <td>
                                  <span className={`badge ${statusBadgeClass(t.status)}`}>{t.status}</span>
                                </td>
                                <td>{t.assignedAdminName || '—'}</td>
                                <td>{fmt(t.updatedAt || t.createdAt)}</td>
                                <td className="text-end" style={{ whiteSpace: 'nowrap' }}>
                                  {!assigned ? (
                                    <button
                                      className="btn btn-sm btn-primary me-2"
                                      onClick={() => claim(t._id)}
                                    >
                                      Claim
                                    </button>
                                  ) : assignedToMe ? (
                                    <button
                                      className="btn btn-sm btn-outline-secondary me-2"
                                      onClick={() => release(t._id)}
                                    >
                                      Release
                                    </button>
                                  ) : null}
                                  <Link to={`/dashboard/support/${t._id}`} className="btn btn-sm btn-success">
                                    Open
                                  </Link>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {!loading && totalPages > 1 && (
                <div className="card-footer border-0">
                  <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                    <div className="text-muted">
                      Showing <span className="fw-semibold">{start + 1}</span> to{' '}
                      <span className="fw-semibold">{Math.min(start + rowsPerPage, filtered.length)}</span> of{' '}
                      <span className="fw-semibold">{filtered.length}</span>
                    </div>
                    <div>
                      <button
                        className="btn btn-sm btn-outline-secondary"
                        disabled={currentPage === 1}
                        onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                      >
                        Previous
                      </button>
                      <button
                        className="btn btn-sm btn-outline-secondary ms-2"
                        disabled={currentPage >= totalPages}
                        onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
