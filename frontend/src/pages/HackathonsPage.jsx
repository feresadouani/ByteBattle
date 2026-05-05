import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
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

/** Liste + détail hackathon dans une seule page (URL /hackathons ou /hackathons/:id). */
export default function HackathonsPage() {
  const { id: detailId } = useParams();

  const [list, setList] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [h, setH] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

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

  useEffect(() => {
    if (!detailId) {
      setH(null);
      setDetailError('');
      setDetailLoading(false);
      return;
    }
    let alive = true;
    (async () => {
      setDetailLoading(true);
      setDetailError('');
      try {
        const { data } = await axios.get(`${API}/hackathons/${detailId}`);
        if (alive) setH(data);
      } catch (e) {
        if (alive) {
          setDetailError(e.response?.data?.message || 'Hackathon not found.');
          setH(null);
        }
      } finally {
        if (alive) setDetailLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [detailId]);

  const title = useMemo(
    () => (detailId ? h?.title || 'Hackathon' : 'Available Hackathons'),
    [detailId, h?.title],
  );

  const endsMs = h?.endsAt ? new Date(h.endsAt).getTime() : null;
  const isPast =
    endsMs != null && !Number.isNaN(endsMs) && endsMs < Date.now();

  if (detailId) {
    return (
      <div className="body_bg hackathons-page hackathon-detail-page">
        <Header />
        <section className="breadcrumb_part loc-page-hero">
          <div className="container">
            <div className="row justify-content-center">
              <div className="col-lg-10">
                <div className="breadcrumb_iner">
                  <h1 className="h2">{title}</h1>
                  <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                    <p>
                      <Link to="/">Home</Link> <span aria-hidden="true">//</span>{' '}
                      <Link to="/hackathons">Hackathons</Link>
                      {h ? (
                        <>
                          {' '}
                          <span aria-hidden="true">//</span> {h.title}
                        </>
                      ) : null}
                    </p>
                  </nav>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="section_padding hackathons-section hackathon-detail-section">
          <div className="container">
            <div className="row justify-content-center">
              <div className="col-lg-10">
                <Link to="/hackathons" className="btn btn-outline-light btn-sm mb-3 hackathon-back-link">
                  ← ALL the Hackathons
                </Link>

                {detailLoading && (
                  <p className="text-white hackathon-detail-loading">
                    <span className="hackathon-loading-dot" aria-hidden="true" /> Loading…
                  </p>
                )}
                {detailError && <div className="alert alert-danger">{detailError}</div>}

                {!detailLoading && h && (
                  <div className="card hackathon-card hackathon-detail-card hackathon-detail-card--enter">
                    <div className="card-body text-white hackathon-detail-body">
                      <div className="hackathon-detail-desc hackathon-detail-reveal hackathon-detail-reveal--1">
                        {h.description}
                      </div>

                      <hr className="hackathon-detail-divider hackathon-detail-reveal hackathon-detail-reveal--2" />

                      <div className="hackathon-detail-facts">
                        <div className="hackathon-card__meta-grid hackathon-detail-reveal hackathon-detail-reveal--3">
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

                        <div className="hackathon-detail-panel hackathon-detail-reveal hackathon-detail-reveal--4">
                          <span className="hackathon-detail-panel__label">Submission Window</span>
                          <p className="hackathon-detail-panel__text mb-0">
                            Last hour before deadline
                            {h.submissionOpensAt && h.submissionClosesAt ? (
                              <>
                                {' '}
                                — entre{' '}
                                <time dateTime={h.submissionOpensAt}>{fmt(h.submissionOpensAt)}</time> et{' '}
                                <time dateTime={h.submissionClosesAt}>{fmt(h.submissionClosesAt)}</time>
                              </>
                            ) : (
                              '.'
                            )}
                          </p>
                        </div>

                        <div className="hackathon-detail-panel hackathon-detail-reveal hackathon-detail-reveal--5">
                          <span className="hackathon-detail-panel__label">Participation</span>
                          <p className="hackathon-detail-panel__text mb-0">
                            {h.participationKind === 'INDIVIDUAL_ONLY' && <>Individual only.</>}
                            {h.participationKind === 'GROUP_ONLY' && (
                              <>
                                Group only
                                {h.groupMemberCount != null
                                  ? ` (${h.groupMemberCount} member(s) per team).`
                                  : '.'}
                              </>
                            )}
                            {(!h.participationKind || h.participationKind === 'EITHER') &&
                              (h.groupMemberCount != null ? (
                                <>
                                  Individual or group — required members:{' '}
                                  <strong>{h.groupMemberCount}</strong> person(s).
                                </>
                              ) : (
                                <>Individual or group (2 to 50 people if team).</>
                              ))}
                          </p>
                        </div>

                        <div className="hackathon-detail-status hackathon-detail-reveal hackathon-detail-reveal--6">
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
                              {h.submissionReason || 'Submission not available yet'}
                            </span>
                          )}
                        </div>
                      </div>

                      {h.canSubmit ? (
                        <div className="hackathon-detail-cta hackathon-detail-reveal hackathon-detail-reveal--7">
                          <p className="hackathon-detail-cta-note mb-2">
                            You can submit the GitHub link to your project.
                          </p>
                          <Link
                            to={`/project-review?hackathon=${encodeURIComponent(h.id)}`}
                            className="btn btn_1 hackathon-detail-cta-btn btn-lg"
                          >
                            Open Project Review Form
                          </Link>
                        </div>
                      ) : (
                        <div
                          className="hackathon-detail-closed hackathon-detail-reveal hackathon-detail-reveal--7"
                          role="status"
                        >
                          {h.submissionReason || 'Submission is not available at this time.'}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
        <Footer />
      </div>
    );
  }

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
              {list.map((item, index) => {
                const itemEndsMs = item.endsAt ? new Date(item.endsAt).getTime() : null;
                const itemPast =
                  itemEndsMs != null && !Number.isNaN(itemEndsMs) && itemEndsMs < Date.now();
                let participationLabel =
                  item.participationKind === 'INDIVIDUAL_ONLY'
                    ? 'Individual'
                    : item.participationKind === 'GROUP_ONLY'
                      ? `Group${item.groupMemberCount != null ? ` (${item.groupMemberCount} pers.)` : ''}`
                      : item.groupMemberCount != null
                        ? `Indiv. / group (${item.groupMemberCount} pers.)`
                        : 'Indiv. or group';
                return (
                  <div key={item.id} className="col-md-6 col-lg-4 mb-4">
                    <article
                      className="card hackathon-card hackathon-card--enter h-100"
                      style={{ animationDelay: `${Math.min(index, 14) * 0.055}s` }}
                    >
                      <div className="card-body d-flex flex-column hackathon-card__inner">
                        <h2 className="h5 card-title text-white hackathon-card__title">{item.title}</h2>
                        <p className="hackathon-card__desc flex-grow-1 text-truncate-3">{item.description}</p>

                        <div className="hackathon-card__meta" aria-label="Hackathon information">
                          <div className="hackathon-card__meta-grid">
                            <div className="hackathon-card__meta-item">
                              <span className="hackathon-card__meta-label">Start</span>
                              <time className="hackathon-card__meta-value" dateTime={item.startsAt || undefined}>
                                {fmt(item.startsAt)}
                              </time>
                            </div>
                            <div className="hackathon-card__meta-item">
                              <span className="hackathon-card__meta-label">End</span>
                              <time className="hackathon-card__meta-value" dateTime={item.endsAt || undefined}>
                                {fmt(item.endsAt)}
                              </time>
                            </div>
                          </div>

                          <div className="hackathon-card__status-row">
                            {item.canSubmit ? (
                              <span className="hackathon-badge hackathon-badge--open">
                                <span className="hackathon-badge__dot" aria-hidden="true" />
                                Submission Open
                              </span>
                            ) : itemPast ? (
                              <span className="hackathon-badge hackathon-badge--ended">
                                {item.submissionReason || 'Hackathon ended'}
                              </span>
                            ) : (
                              <span className="hackathon-badge hackathon-badge--waiting">
                                {item.submissionReason || 'Submission Closed'}
                              </span>
                            )}
                          </div>

                          <div className="hackathon-card__participation">
                            <span className="hackathon-card__participation-label">Participation</span>
                            <span className="hackathon-card__participation-value">{participationLabel}</span>
                          </div>
                        </div>

                        <Link
                          to={`/hackathons/${item.id}`}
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
