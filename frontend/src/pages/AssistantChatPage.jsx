import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import axios from 'axios';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import { useAuth } from '../context/AuthContext';
import './AssistantChatPage.css';

const API = API_BASE_URL;

function extractApiError(error, fallbackMessage) {
  const payload = error?.response?.data;
  if (typeof payload?.message === 'string' && payload.message.trim()) {
    return payload.message;
  }
  if (Array.isArray(payload?.message) && payload.message.length > 0) {
    return payload.message.join(', ');
  }
  if (typeof payload?.error === 'string' && payload.error.trim()) {
    return payload.error;
  }
  if (typeof error?.message === 'string' && error.message.trim()) {
    return error.message;
  }
  return fallbackMessage;
}

function formatTime(value) {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString();
}

function TypingDots() {
  return (
    <span className="assistant-typing-dots" aria-hidden="true">
      <span />
      <span />
      <span />
    </span>
  );
}

export default function AssistantChatPage() {
  const { user, loading } = useAuth();
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState('');
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [actionConversationId, setActionConversationId] = useState('');
  const [menuConversationId, setMenuConversationId] = useState('');
  const [renameTarget, setRenameTarget] = useState(null);
  const [renameValue, setRenameValue] = useState('');
  const [error, setError] = useState('');
  const threadRef = useRef(null);
  const shouldStickRef = useRef(true);
  const menuWrapperRef = useRef(null);

  const canSend = useMemo(() => input.trim().length > 0 && !busy, [input, busy]);

  const sortConversations = (list) => {
    return [...(list ?? [])].sort((a, b) => {
      const pinDelta = Number(!!b?.pinned) - Number(!!a?.pinned);
      if (pinDelta !== 0) return pinDelta;
      return new Date(b?.updatedAt || 0).getTime() - new Date(a?.updatedAt || 0).getTime();
    });
  };

  const refreshConversations = async () => {
    const { data } = await axios.get(`${API}/assistant/conversations`, {
      withCredentials: true,
    });
    return sortConversations(data?.conversations ?? []);
  };

  const loadConversation = async (conversationId) => {
    setLoadingConversation(true);
    setError('');
    try {
      const { data } = await axios.get(`${API}/assistant/conversation`, {
        params: conversationId ? { conversationId } : undefined,
        withCredentials: true,
      });
      setActiveConversationId(data?.conversationId ?? '');
      setMessages(data?.messages ?? []);
      shouldStickRef.current = true;
    } catch (e) {
      setError(extractApiError(e, 'Failed to load conversation.'));
    } finally {
      setLoadingConversation(false);
    }
  };

  const loadInitialState = async () => {
    setError('');
    try {
      const list = await refreshConversations();
      setConversations(list);
      if (list.length > 0) {
        await loadConversation(list[0].id);
      } else {
        await createConversation();
      }
    } catch (e) {
      setError(extractApiError(e, 'Failed to load conversations.'));
    }
  };

  const createConversation = async () => {
    setError('');
    try {
      const { data } = await axios.post(
        `${API}/assistant/conversations`,
        {},
        { withCredentials: true },
      );
      const created = data?.conversation;
      if (!created?.id) return;

      setConversations((prev) => sortConversations([created, ...(prev ?? [])]));
      setActiveConversationId(created.id);
      setMessages([]);
      shouldStickRef.current = true;
    } catch (e) {
      setError(extractApiError(e, 'Failed to create conversation.'));
    }
  };

  useEffect(() => {
    if (!user) return;
    void loadInitialState();
  }, [user]);

  const submitRenameConversation = async () => {
    if (!renameTarget?.id) return;

    const trimmed = renameValue.trim();
    if (!trimmed) {
      setError('Title cannot be empty.');
      return;
    }

    setError('');
    setActionConversationId(renameTarget.id);
    try {
      const { data } = await axios.patch(
        `${API}/assistant/conversations/${renameTarget.id}`,
        { title: trimmed },
        { withCredentials: true },
      );

      if (data?.conversation) {
        setConversations((prev) => {
          const filtered = prev.filter((c) => c.id !== data.conversation.id);
          return sortConversations([data.conversation, ...filtered]);
        });
      }
      setRenameTarget(null);
      setRenameValue('');
    } catch (e) {
      setError(extractApiError(e, 'Failed to rename conversation.'));
    } finally {
      setActionConversationId('');
    }
  };

  const togglePinConversation = async (item) => {
    setError('');
    setActionConversationId(item.id);
    try {
      const { data } = await axios.patch(
        `${API}/assistant/conversations/${item.id}`,
        { pinned: !item?.pinned },
        { withCredentials: true },
      );

      if (data?.conversation) {
        setConversations((prev) => {
          const filtered = prev.filter((c) => c.id !== data.conversation.id);
          return sortConversations([data.conversation, ...filtered]);
        });
      }
    } catch (e) {
      setError(extractApiError(e, 'Failed to update pin status.'));
    } finally {
      setActionConversationId('');
    }
  };

  const deleteConversation = async (item) => {
    setMenuConversationId('');
    const confirmed = window.confirm('Delete this conversation? This cannot be undone.');
    if (!confirmed) return;

    setError('');
    setActionConversationId(item.id);
    try {
      await axios.delete(`${API}/assistant/conversations/${item.id}`, {
        withCredentials: true,
      });

      const remaining = conversations.filter((c) => c.id !== item.id);
      setConversations(remaining);

      if (item.id === activeConversationId) {
        if (remaining.length > 0) {
          await loadConversation(remaining[0].id);
        } else {
          await createConversation();
        }
      }
    } catch (e) {
      setError(extractApiError(e, 'Failed to delete conversation.'));
    } finally {
      setActionConversationId('');
    }
  };

  useEffect(() => {
    if (!menuConversationId) return;

    const onPointerDown = (event) => {
      if (!menuWrapperRef.current) return;
      if (!menuWrapperRef.current.contains(event.target)) {
        setMenuConversationId('');
      }
    };

    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [menuConversationId]);

  useEffect(() => {
    const el = threadRef.current;
    if (!el) return;
    if (shouldStickRef.current || busy) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, busy, activeConversationId]);

  const onThreadScroll = () => {
    const el = threadRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    shouldStickRef.current = distanceFromBottom < 80;
  };

  const send = async () => {
    const content = input.trim();
    if (!content || busy) return;

    setBusy(true);
    setError('');

    // optimistic user message
    const optimistic = {
      role: 'user',
      content,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimistic]);
    setInput('');

    try {
      const { data } = await axios.post(
        `${API}/assistant/message`,
        { content, conversationId: activeConversationId || undefined },
        { withCredentials: true },
      );
      setMessages(data?.messages ?? []);

      if (data?.conversation) {
        setConversations((prev) => {
          const filtered = prev.filter((item) => item.id !== data.conversation.id);
          return sortConversations([data.conversation, ...filtered]);
        });
      }
      if (data?.conversationId) {
        setActiveConversationId(data.conversationId);
      }
    } catch (e) {
      setError(extractApiError(e, 'Failed to send message.'));
      // keep optimistic message, user can retry
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = (e) => {
    e.preventDefault();
    void send();
  };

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
                <h2>AI Chat</h2>
                <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                  <p>
                    <Link to="/">Home</Link> <span aria-hidden="true">//</span> AI Chat
                  </p>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="section_padding">
        <div className="container-fluid assistant-page-wrap">
          <div className="row justify-content-center">
            <div className="col-12 assistant-page-col">
              <div className="card assistant-chat-card">
                <div className="card-body">
                  {error && (
                    <div className="alert alert-danger" role="alert">
                      {error}
                    </div>
                  )}

                  <div className="row g-3 assistant-layout">
                    <div className="col-lg-3 col-xl-3">
                      <aside className="assistant-sidebar">
                        <button
                          type="button"
                          className="btn_1 assistant-new-convo-btn"
                          onClick={() => {
                            void createConversation();
                          }}
                          disabled={busy || loadingConversation}
                        >
                          + New conversation
                        </button>

                        <div className="assistant-convo-list">
                          {conversations.length === 0 ? (
                            <p className="assistant-convo-empty mb-0">No conversations yet.</p>
                          ) : (
                            conversations.map((item) => (
                              <div
                                key={item.id}
                                className={`assistant-convo-item ${
                                  item.id === activeConversationId ? 'is-active' : ''
                                }`}
                              >
                                <div
                                  className={`assistant-convo-item-head ${menuConversationId === item.id ? 'is-open' : ''}`}
                                  ref={menuConversationId === item.id ? menuWrapperRef : null}
                                >
                                  <button
                                    type="button"
                                    className="assistant-convo-menu-btn"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setMenuConversationId((prev) => (prev === item.id ? '' : item.id));
                                    }}
                                    aria-label="Conversation options"
                                    disabled={actionConversationId === item.id || busy || loadingConversation}
                                  >
                                    ...
                                  </button>
                                  {menuConversationId === item.id && (
                                    <div className="assistant-convo-menu" role="menu">
                                      <button
                                        type="button"
                                        className="assistant-convo-menu-item"
                                        onClick={() => {
                                          setMenuConversationId('');
                                          void togglePinConversation(item);
                                        }}
                                        disabled={actionConversationId === item.id || busy || loadingConversation}
                                      >
                                        {item?.pinned ? 'Unpin' : 'Pin'}
                                      </button>
                                      <button
                                        type="button"
                                        className="assistant-convo-menu-item"
                                        onClick={() => {
                                          setMenuConversationId('');
                                          setRenameTarget(item);
                                          setRenameValue(item?.title || 'New conversation');
                                        }}
                                        disabled={actionConversationId === item.id || busy || loadingConversation}
                                      >
                                        Rename
                                      </button>
                                      <button
                                        type="button"
                                        className="assistant-convo-menu-item danger"
                                        onClick={() => {
                                          void deleteConversation(item);
                                        }}
                                        disabled={actionConversationId === item.id || busy || loadingConversation}
                                      >
                                        Delete
                                      </button>
                                    </div>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  className="assistant-convo-main"
                                  onClick={() => {
                                    if (item.id === activeConversationId || loadingConversation) return;
                                    void loadConversation(item.id);
                                  }}
                                  disabled={loadingConversation}
                                >
                                  <div className="assistant-convo-title-row">
                                    <span className="assistant-convo-title">{item.title || 'New conversation'}</span>
                                    {item?.pinned && <span className="assistant-convo-pin-badge">Pinned</span>}
                                  </div>
                                  <div className="assistant-convo-time">{formatTime(item.updatedAt)}</div>
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </aside>
                    </div>

                    <div className="col-lg-9 col-xl-9">
                      <div className="assistant-chat-main">
                        <div className="assistant-chat-topbar">
                          <h6 className="mb-0 text-white">AI Assistant</h6>
                          {loadingConversation && (
                            <span className="assistant-loading-badge">
                              <TypingDots />
                              <span>Loading...</span>
                            </span>
                          )}
                        </div>

                        <div className="assistant-thread" ref={threadRef} onScroll={onThreadScroll}>
                    {messages.length === 0 ? (
                      <div className="assistant-empty-state">
                        <h6 className="assistant-empty-title">Start your chat</h6>
                        <p className="text-muted mb-0">
                          Ask anything about the platform, competitions, or support workflow.
                        </p>
                      </div>
                    ) : (
                      messages.map((m, idx) => {
                        const isUser = m?.role === 'user';
                        return (
                          <div
                            key={`${idx}-${m?.role}`}
                            className={`assistant-msg-row ${isUser ? 'mine' : 'theirs'}`}
                          >
                            <div className={`assistant-bubble ${isUser ? 'mine' : 'theirs'}`}>
                              <div className="text-white assistant-bubble-content">
                                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                                  {typeof m?.content === 'string' ? m.content : ''}
                                </ReactMarkdown>
                              </div>
                              <div className="assistant-msg-meta">
                                {isUser ? 'You' : 'AI'} {m?.createdAt ? `• ${formatTime(m.createdAt)}` : ''}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}

                    {busy && (
                      <div className="assistant-msg-row theirs">
                        <div className="assistant-bubble theirs assistant-thinking-bubble">
                          <div className="assistant-thinking-line">
                            <TypingDots />
                            <span>AI is thinking...</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <form onSubmit={onSubmit} className="mt-3 assistant-send-row">
                    <div className="d-flex gap-2 assistant-send-inner">
                      <input
                        className="form-control assistant-input"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder="Type your message..."
                        disabled={busy}
                      />
                      <button
                        type="submit"
                        className={`btn_1 assistant-send-btn ${busy ? 'is-busy' : ''}`}
                        disabled={!canSend}
                      >
                        {busy ? (
                          <span className="assistant-send-busy-text">
                            <TypingDots />
                            <span>Sending</span>
                          </span>
                        ) : (
                          'Send'
                        )}
                      </button>
                    </div>
                  </form>

                  <p className="text-muted mt-3 mb-0 assistant-caption">
                    Your chat history is saved to your account.
                  </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {renameTarget && (
        <div className="assistant-modal-backdrop" role="presentation" onClick={() => {
          if (actionConversationId) return;
          setRenameTarget(null);
          setRenameValue('');
        }}>
          <div className="assistant-modal-card" role="dialog" aria-modal="true" aria-label="Rename conversation" onClick={(e) => e.stopPropagation()}>
            <h5 className="assistant-modal-title">Rename conversation</h5>
            <input
              className="form-control assistant-modal-input"
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              placeholder="Conversation title"
              maxLength={80}
              autoFocus
              disabled={!!actionConversationId}
            />
            <div className="assistant-modal-actions">
              <button
                type="button"
                className="assistant-modal-btn"
                onClick={() => {
                  if (actionConversationId) return;
                  setRenameTarget(null);
                  setRenameValue('');
                }}
                disabled={!!actionConversationId}
              >
                Cancel
              </button>
              <button
                type="button"
                className="assistant-modal-btn primary"
                onClick={() => {
                  void submitRenameConversation();
                }}
                disabled={!!actionConversationId}
              >
                {actionConversationId ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
