import logoImg from '../assets/img/logo.png';

export default function Footer() {
  return (
    <footer className="footer_part">
      <div className="footer_top">
        <div className="container">
          <div className="row">
            <div className="col-12 col-sm-6 col-lg-3">
              <div className="single_footer_part about_part">
                <a href="/" className="footer_logo_iner">
                  <img src={logoImg} alt="LoC" loading="lazy" decoding="async" width="96" height="48" style={{maxHeight: '56px', width: 'auto'}} />
                </a>
                <p className="about_text">1v1 coding battles — rapid head-to-head coding challenges styled for competitive coders.</p>
              </div>
            </div>

            <div className="col-12 col-sm-6 col-lg-3">
              <div className="single_footer_part contact_part">
                <h4>Contact Info</h4>
                <p className="contact_line">Address: 1, 2 rue André Ampère - 2083 - Pôle Technologique - El Ghazala.</p>
                <p className="contact_line">Phone: +216 21287042</p>
                <p className="contact_line">Email: loc.organization@gmail.com</p>
              </div>
            </div>

            <div className="col-12 col-sm-6 col-lg-3">
              <div className="single_footer_part links_part">
                <h4>Important Link</h4>
                <ul className="list-unstyled">
                  <li><a href="/profile">My Account</a></li>
                  <li><a href="/competitions">Competition</a></li>
                  <li><a href="/challenges">Challenge Path</a></li>
                  <li><a href="/mode/queue">Queue</a></li>
                  <li><a href="/leaderboard">LeaderBoard</a></li>
                  <li><a href="/assistant">Assistant</a></li>
                </ul>
              </div>
            </div>

            <div className="col-12 col-sm-6 col-lg-3">
              <div className="single_footer_part social_part">
                <h4>Follow</h4>
                <ul className="list-unstyled social_list">
                  <li><a href="#" aria-label="facebook"><i className="fab fa-facebook-f" /></a></li>
                  <li><a href="#" aria-label="instagram"><i className="fab fa-instagram" /></a></li>
                  <li><a href="#" aria-label="twitter"><i className="fab fa-x-twitter" /></a></li>
                  <li><a href="#" aria-label="youtube"><i className="fab fa-youtube" /></a></li>
                </ul>
              </div>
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
