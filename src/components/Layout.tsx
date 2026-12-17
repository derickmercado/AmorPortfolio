import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router-dom';
import { profile } from '../content/profile';
import { projects } from '../content/projects';
import './layout.css';

export function Layout() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const isHome = pathname === '/';

  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className={`site-header${isHome ? ' site-header--home' : ''}`}>
        <Link to="/" className="site-header__name">{profile.name}</Link>
        <button
          className="site-header__toggle"
          aria-expanded={menuOpen}
          aria-controls="site-nav"
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? 'Close' : 'Menu'}
        </button>
        <nav id="site-nav" aria-label="Main" className={`site-nav${menuOpen ? ' is-open' : ''}`}>
          <ul>
            <li className="site-nav__group">
              <span className="site-nav__label">Projects</span>
              <ul>
                {projects.map((p) => (
                  <li key={p.slug}>
                    <NavLink to={`/projects/${p.slug}`}>
                      <span className="site-nav__num" aria-hidden="true">0{p.number}</span> {p.title}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </li>
            <li><NavLink to="/about">About</NavLink></li>
            <li><NavLink to="/contact">Contact</NavLink></li>
          </ul>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        <Outlet />
      </main>
      {!isHome && (
        <footer className="site-footer">
          <div className="container site-footer__inner">
            <span className="heading-md">{profile.name}</span>
            <span>{profile.location}</span>
            <a href={`mailto:${profile.email}`}>{profile.email}</a>
          </div>
        </footer>
      )}
      <ScrollRestoration />
    </>
  );
}
