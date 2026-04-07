import { Link, Navigate } from 'react-router-dom';
import Header from '../components/Header';
import Footer from '../components/Footer';
import { useAuth } from '../context/AuthContext';

export default function SupportPage() {
  const { user, loading } = useAuth();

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
                <h2>Support</h2>
                <nav className="breadcrumb_iner_item" aria-label="Breadcrumb">
                  <p>
                    <Link to="/">Home</Link> <span aria-hidden="true">//</span> Support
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
            <div className="col-lg-8">
              <div className="card" style={{ background: 'rgba(16,18,38,0.92)', border: '1px solid rgba(255,255,255,0.08)' }}>
                <div className="card-body">
                  <h4 className="text-white mb-2">Need help?</h4>
                  <p className="text-muted mb-4">Create a ticket or view your existing conversations.</p>

                  <div className="d-flex flex-wrap gap-2">
                    <Link to="/support/new" className="btn_1">Create a Ticket</Link>
                    <Link to="/support/my" className="btn_2">View My Tickets</Link>
                    <Link to="/project-review" className="btn_2">Submit Project for Review</Link>
                    {user?.role === 'ADMIN' && (
                      <Link to="/support/incoming" className="btn_2">Incoming Tickets</Link>
                    )}
                  </div>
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
