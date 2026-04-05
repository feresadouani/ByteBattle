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

  return (
    <div className="body_bg">
      <Header />
      <section className="breadcrumb_part">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-10">
              <div className="breadcrumb_iner">
                <h1 className="h2">{h?.title || 'Hackathon'}</h1>
                <nav className="breadcrumb_iner_item" aria-label="Fil d'Ariane">
                  <p>
                    Home <span aria-hidden="true">//</span>{' '}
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

      <section className="section_padding">
        <div className="container">
          <div className="row justify-content-center">
            <div className="col-lg-10">
              <Link to="/hackathons" className="btn btn-outline-light btn-sm mb-3">
                ← Tous les hackathons
              </Link>

              {loading && <p className="text-white">Chargement…</p>}
              {error && <div className="alert alert-danger">{error}</div>}

              {!loading && h && (
                <div className="card hackathon-card">
                  <div className="card-body text-white">
                    <p className="lead" style={{ whiteSpace: 'pre-wrap' }}>
                      {h.description}
                    </p>
                    <hr style={{ borderColor: '#4a4a6e' }} />
                    <ul className="list-unstyled">
                      <li>
                        <strong className="text-info">Début :</strong> {fmt(h.startsAt)}
                      </li>
                      <li>
                        <strong className="text-info">Fin :</strong> {fmt(h.endsAt)}
                      </li>
                      <li className="mt-2">
                        <strong className="text-info">Fenêtre de soumission :</strong>{' '}
                        dernière heure avant la fin
                        {h.submissionOpensAt && h.submissionClosesAt
                          ? ` — entre ${fmt(h.submissionOpensAt)} et ${fmt(h.submissionClosesAt)}`
                          : '.'}
                      </li>
                      <li className="mt-2">
                        <strong className="text-info">Participation :</strong>{' '}
                        {h.participationKind === 'INDIVIDUAL_ONLY' && <>individuelle uniquement.</>}
                        {h.participationKind === 'GROUP_ONLY' && (
                          <>
                            en groupe uniquement
                            {h.groupMemberCount != null
                              ? ` (${h.groupMemberCount} membre(s) par équipe)`
                              : '.'}
                          </>
                        )}
                        {(!h.participationKind || h.participationKind === 'EITHER') &&
                          (h.groupMemberCount != null ? (
                            <>
                              individuelle ou en groupe — effectif groupe imposé :{' '}
                              <strong>{h.groupMemberCount}</strong> personne(s).
                            </>
                          ) : (
                            <>individuelle ou en groupe (taille du groupe libre entre 2 et 50).</>
                          ))}
                      </li>
                    </ul>

                    {h.canSubmit ? (
                      <div className="mt-4">
                        <p className="text-success font-weight-bold mb-2">
                          Vous pouvez soumettre le lien GitHub de votre projet.
                        </p>
                        <Link
                          to={`/project-review?hackathon=${encodeURIComponent(h.id)}`}
                          className="btn btn_1"
                        >
                          Ouvrir le formulaire Project Review
                        </Link>
                      </div>
                    ) : (
                      <div className="alert alert-warning mt-4 mb-0" role="status">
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
