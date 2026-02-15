import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import logoImg from '../assets/img/logo.png';
import './Header.css';

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFixed, setIsFixed] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setIsFixed(window.scrollY > 50);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const headerClass = `main_menu single_page_menu${isFixed ? ' menu_fixed animated fadeInDown' : ''}`;

  return (
    <header className={headerClass}>
      <div className="container">
        <div className="row align-items-center">
          <div className="col-lg-12">
            <nav className="navbar navbar-expand-lg navbar-light">
              <a className="navbar-brand" href="/">
                <img
                src={logoImg}
                alt="logo"
                className="header-logo"
                width={200}
                height={42}
                fetchPriority="high"
                decoding="async"
              />
              </a>
              <button
                className="navbar-toggler"
                type="button"
                onClick={() => setMenuOpen(!menuOpen)}
                aria-expanded={menuOpen}
                aria-label="Toggle navigation"
              >
                <span className="menu_icon"><i className="fas fa-bars" /></span>
              </button>

              <div
                className={`collapse navbar-collapse main-menu-item ${menuOpen ? 'show' : ''}`}
                id="navbarSupportedContent"
              >
                <ul className="navbar-nav">
                  <li className="nav-item">
                    <a className="nav-link" href="/">Home</a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="/fighter">Fighter</a>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="/team">Team</a>
                  </li>
                  <li className="nav-item dropdown">
                    <a className="nav-link dropdown-toggle" href="/blog" id="navbarDropdown" role="button" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false">
                      Blog
                    </a>
                    <div className="dropdown-menu" aria-labelledby="navbarDropdown">
                      <a className="dropdown-item" href="/blog">Blog</a>
                      <a className="dropdown-item" href="/single-blog">Single blog</a>
                    </div>
                  </li>
                  <li className="nav-item dropdown">
                    <a className="nav-link dropdown-toggle" href="/pages" id="navbarDropdown1" role="button" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false">
                      Pages
                    </a>
                    <div className="dropdown-menu" aria-labelledby="navbarDropdown1">
                      <a className="dropdown-item" href="/elements">Elements</a>
                      <Link className="dropdown-item" to="/dashboard">Dashboard Projects</Link>
                    </div>
                  </li>
                  <li className="nav-item">
                    <a className="nav-link" href="/contact">Contact</a>
                  </li>
                </ul>
              </div>
              <a href="#" className="btn_1 d-none d-sm-block">Login</a>
            </nav>
          </div>
        </div>
      </div>
    </header>
  );
}
