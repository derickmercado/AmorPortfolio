import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { profile } from '../content/profile';
import './pages.css';

export default function NotFound() {
  useEffect(() => { document.title = `Page not found: ${profile.name}`; }, []);
  return (
    <div className="container page">
      <header className="page__head">
        <p className="eyebrow">Page not found</p>
        <h1 className="heading-xl">Nothing here</h1>
        <p className="page__sub">The page you were looking for does not exist.</p>
      </header>
      <Link className="btn" to="/">Back to the projects</Link>
    </div>
  );
}
