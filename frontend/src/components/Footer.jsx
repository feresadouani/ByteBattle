import { Link } from 'react-router-dom';
import { FaFacebookF, FaInstagram, FaYoutube } from 'react-icons/fa';
import { FaXTwitter } from 'react-icons/fa6';
import logoImg from '../assets/img/logo-optimized.webp';

export default function Footer() {
  return (
    <footer className="footer_part" aria-labelledby="footer-heading">
      <h2 id="footer-heading" className="sr-only">Footer</h2>
      <div className="footer_top">
        <div className="container">
          <div className="row">
            <div className="col-12 col-sm-6 col-lg-3">
              <div className="single_footer_part about_part">
                <Link to="/" className="footer_logo_iner" aria-label="Go to ByteBattle homepage">
                  <img src={logoImg} alt="ByteBattle Logo" loading="lazy" decoding="async" width="96" height="48" style={{maxHeight: '56px', width: 'auto'}} />
                </Link>
                <p className="about_text">1v1 coding battles — rapid head-to-head coding challenges styled for competitive coders.</p>
              </div>
            </div>

            <div className="col-12 col-sm-6 col-lg-3">
              <section className="single_footer_part contact_part" aria-labelledby="contact-info">
                <h3 id="contact-info">Contact Info</h3>
                <address className="mb-0">
                  <p className="contact_line">Address: 1, 2 rue André Ampère - 2083 - Pôle Technologique - El Ghazala.</p>
                  <p className="contact_line">Phone: <a href="tel:+21621287042" aria-label="Call us at +216 21287042">+216 21287042</a></p>
                  <p className="contact_line">Email: <a href="mailto:loc.organization@gmail.com" aria-label="Email us at loc.organization@gmail.com">loc.organization@gmail.com</a></p>
                </address>
              </section>
            </div>

            <div className="col-12 col-sm-6 col-lg-3">
              <section className="single_footer_part links_part" aria-labelledby="important-links">
                <h3 id="important-links">Important Link</h3>
                <ul className="list-unstyled">
                  <li><Link to="/profile">My Account</Link></li>
                  <li><Link to="/competitions">Competition</Link></li>
                  <li><Link to="/challenges">Challenge Path</Link></li>
                  <li><Link to="/mode/queue">Queue</Link></li>
                  <li><Link to="/leaderboard">LeaderBoard</Link></li>
                  <li><Link to="/assistant">Assistant</Link></li>
                </ul>
              </section>
            </div>

            <div className="col-12 col-sm-6 col-lg-3">
              <section className="single_footer_part social_part" aria-labelledby="follow-us">
                <h3 id="follow-us">Follow</h3>
                <ul className="list-unstyled social_list">
                  <li><a href="#" aria-label="Follow us on Facebook"><FaFacebookF aria-hidden="true" /></a></li>
                  <li><a href="#" aria-label="Follow us on Instagram"><FaInstagram aria-hidden="true" /></a></li>
                  <li><a href="#" aria-label="Follow us on X (formerly Twitter)"><FaXTwitter aria-hidden="true" /></a></li>
                  <li><a href="#" aria-label="Follow us on YouTube"><FaYoutube aria-hidden="true" /></a></li>
                </ul>
              </section>
            </div>
          </div>
        </div>
      </div>
      <div className="copygight_text">
        <div className="container">
          <div className="row align-items-center">
            <div className="col-12 text-center">
              <div className="copyright_text">
                <p>
                  Copyright © 2026 All rights reserved | Made by LeaugeOfCode Team
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
