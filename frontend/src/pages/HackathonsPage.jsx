import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { API_BASE_URL } from '../config/api';
import './HackathonsPage.css';

const API = API_BASE_URL;

function fmt(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function HackathonsPage() {
  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await axios.get(`${API}/hackathons`, {
        params: { q: q.trim() || undefined },
      });
      setList(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.response?.data?.message || 'Unable to load hackathons.');
      setList([]);
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    const t = setTimeout(() => void load(), q.trim() ? 300 : 0);
    return () => clearTimeout(t);
  }, [load]);

  const title = useMemo(() => 'Available Hackathons', []);

  return (
    <div className="body_bg hackathons-page">
      <Header />
      <section className="breadcrumb_part loc-page-hero">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-8">
              <div className="breadcrumb_iner">
                <h1 className="h2">{title}</h1>
                <nav className="breadcrumb_iner_item" aria-label="Navigation">
                  <p>
                    <Link to="/">Home</Link> <span aria-hidden="true">//</span>{' '}
                    <Link to="/hackathons">Hackathons</Link>
                  </p>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main id="main-content" className="section_padding hackathons-section" role="main">
        <div className="container">
          <div className="row justify-content-center mb-4">
            <div className="col-lg-8 hackathons-search-block">
              <label htmlFor="hack-search" className="text-white font-weight-bold d-block mb-2">
                Search a Hackathon
              </label>
              <input
                id="hack-search"
                type="search"
                className="form-control hackathons-search"
                placeholder="Title or keywords in description..."
                value={q}
                onChange={(e) => setQ(e.target.value)}
                autoComplete="off"
              />
              <p className="text-muted small mt-2 mb-0">
                GitHub link submission (Project Review page) is only possible during the{' '}
                <strong>last hour before the end date</strong> of each hackathon.
              </p>
            </div>
          </div>

          {error && <div className="alert alert-danger">{error}</div>}

          {loading ? (
            <div className="text-center text-white py-5">Loading...</div>
          ) : list.length === 0 ? (
            <div className="text-center text-muted py-5">
              No hackathons found for this search.
            </div>
          ) : (
            <div className="row hackathons-grid">
              {list.map((h, index) => {
                const endsMs = h.endsAt ? new Date(h.endsAt).getTime() : null;
                const isPast = endsMs != null && !Number.isNaN(endsMs) && endsMs < Date.now();
                let participationLabel =
                  h.participationKind === 'INDIVIDUAL_ONLY'
                    ? 'Individual'
                    : h.participationKind === 'GROUP_ONLY'
                      ? `Group${h.groupMemberCount != null ? ` (${h.groupMemberCount} pers.)` : ''}`
                      : h.groupMemberCount != null
                        ? `Indiv. / group (${h.groupMemberCount} pers.)`
                        : 'Indiv. or group';
                return (
                  <div key={h.id} className="col-md-6 col-lg-4 mb-4">
                    <article
                      className="card hackathon-card hackathon-card--enter h-100"
                      style={{ animationDelay: `${Math.min(index, 14) * 0.055}s` }}
                    >
                      <div className="card-body d-flex flex-column hackathon-card__inner">
                        <h2 className="h5 card-title text-white hackathon-card__title">{h.title}</h2>
                        <p className="hackathon-card__desc flex-grow-1 text-truncate-3">{h.description}</p>

                        <div className="hackathon-card__meta" aria-label="Hackathon information">
                          <div className="hackathon-card__meta-grid">
                            <div className="hackathon-card__meta-item">
                              <span className="hackathon-card__meta-label">Start</span>
                              <time className="hackathon-card__meta-value" dateTime={h.startsAt || undefined}>
                                {fmt(h.startsAt)}
                              </time>
                            </div>
                            <div className="hackathon-card__meta-item">
                              <span className="hackathon-card__meta-label">End</span>
                              <time className="hackathon-card__meta-value" dateTime={h.endsAt || undefined}>
                                {fmt(h.endsAt)}
                              </time>
                            </div>
                          </div>

                          <div className="hackathon-card__status-row">
                            {h.canSubmit ? (
                              <span className="hackathon-badge hackathon-badge--open">
                                <span className="hackathon-badge__dot" aria-hidden="true" />
                                Submission Open
                              </span>
                            ) : isPast ? (
                              <span className="hackathon-badge hackathon-badge--ended">
                                {h.submissionReason || 'Hackathon ended'}
                              </span>
                            ) : (
                              <span className="hackathon-badge hackathon-badge--waiting">
                                {h.submissionReason || 'Submission Closed'}
                              </span>
                            )}
                          </div>

                          <div className="hackathon-card__participation">
                            <span className="hackathon-card__participation-label">Participation</span>
                            <span className="hackathon-card__participation-value">{participationLabel}</span>
                          </div>
                        </div>

                        <Link
                          to={`/hackathons/${h.id}`}
                          className="btn btn_1 hackathon-card__cta mt-3 align-self-stretch text-center"
                        >
                          View Details
                        </Link>
                      </div>
                    </article>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
}
