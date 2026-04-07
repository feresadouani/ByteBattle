import { useEffect, useState } from 'react';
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

export default function HackathonDetailPage() {
  const { id } = useParams();
  const [h, setH] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let alive = true;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await axios.get(`${API}/hackathons/${id}`);
        if (alive) setH(data);
      } catch (e) {
        if (alive) {
          setError(e.response?.data?.message || 'Hackathon introuvable.');
          setH(null);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [id]);

  const endsMs = h?.endsAt ? new Date(h.endsAt).getTime() : null;
  const isPast =
    endsMs != null && !Number.isNaN(endsMs) && endsMs < Date.now();

  return (
    <div className="body_bg hackathons-page hackathon-detail-page">
      <Header />
      <section className="breadcrumb_part loc-page-hero">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-10">
              <div className="breadcrumb_iner">
                <h1 className="h2">{h?.title || 'Hackathon'}</h1>
                <nav className="breadcrumb_iner_item" aria-label="Fil d'Ariane">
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
                ← Tous les hackathons
              </Link>

              {loading && (
                <p className="text-white hackathon-detail-loading">
                  <span className="hackathon-loading-dot" aria-hidden="true" /> Chargement…
                </p>
              )}
              {error && <div className="alert alert-danger">{error}</div>}

              {!loading && h && (
                <div className="card hackathon-card hackathon-detail-card hackathon-detail-card--enter">
                  <div className="card-body text-white hackathon-detail-body">
                    <div className="hackathon-detail-desc hackathon-detail-reveal hackathon-detail-reveal--1">
                      {h.description}
                    </div>

                    <hr className="hackathon-detail-divider hackathon-detail-reveal hackathon-detail-reveal--2" />

                    <div className="hackathon-detail-facts">
                      <div className="hackathon-card__meta-grid hackathon-detail-reveal hackathon-detail-reveal--3">
                        <div className="hackathon-card__meta-item">
                          <span className="hackathon-card__meta-label">Début</span>
                          <time className="hackathon-card__meta-value" dateTime={h.startsAt || undefined}>
                            {fmt(h.startsAt)}
                          </time>
                        </div>
                        <div className="hackathon-card__meta-item">
                          <span className="hackathon-card__meta-label">Fin</span>
                          <time className="hackathon-card__meta-value" dateTime={h.endsAt || undefined}>
                            {fmt(h.endsAt)}
                          </time>
                        </div>
                      </div>

                      <div className="hackathon-detail-panel hackathon-detail-reveal hackathon-detail-reveal--4">
                        <span className="hackathon-detail-panel__label">Fenêtre de soumission</span>
                        <p className="hackathon-detail-panel__text mb-0">
                          Dernière heure avant la date de fin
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
                          {h.participationKind === 'INDIVIDUAL_ONLY' && <>Individuelle uniquement.</>}
                          {h.participationKind === 'GROUP_ONLY' && (
                            <>
                              En groupe uniquement
                              {h.groupMemberCount != null
                                ? ` (${h.groupMemberCount} membre(s) par équipe).`
                                : '.'}
                            </>
                          )}
                          {(!h.participationKind || h.participationKind === 'EITHER') &&
                            (h.groupMemberCount != null ? (
                              <>
                                Individuelle ou en groupe — effectif imposé :{' '}
                                <strong>{h.groupMemberCount}</strong> personne(s).
                              </>
                            ) : (
                              <>Individuelle ou en groupe (2 à 50 personnes si équipe).</>
                            ))}
                        </p>
                      </div>

                      <div className="hackathon-detail-status hackathon-detail-reveal hackathon-detail-reveal--6">
                        {h.canSubmit ? (
                          <span className="hackathon-badge hackathon-badge--open">
                            <span className="hackathon-badge__dot" aria-hidden="true" />
                            Soumission ouverte
                          </span>
                        ) : isPast ? (
                          <span className="hackathon-badge hackathon-badge--ended">
                            {h.submissionReason || 'Hackathon terminé'}
                          </span>
                        ) : (
                          <span className="hackathon-badge hackathon-badge--waiting">
                            {h.submissionReason || 'Soumission non disponible pour le moment'}
                          </span>
                        )}
                      </div>
                    </div>

                    {h.canSubmit ? (
                      <div className="hackathon-detail-cta hackathon-detail-reveal hackathon-detail-reveal--7">
                        <p className="hackathon-detail-cta-note mb-2">
                          Vous pouvez soumettre le lien GitHub de votre projet.
                        </p>
                        <Link
                          to={`/project-review?hackathon=${encodeURIComponent(h.id)}`}
                          className="btn btn_1 hackathon-detail-cta-btn btn-lg"
                        >
                          Ouvrir le formulaire Project Review
                        </Link>
                      </div>
                    ) : (
                      <div
                        className="hackathon-detail-closed hackathon-detail-reveal hackathon-detail-reveal--7"
                        role="status"
                      >
                        {h.submissionReason || 'La soumission n’est pas disponible pour le moment.'}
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
