import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { projects } from '../content/projects';
import { profile } from '../content/profile';
import { Picture } from '../components/Picture';
import './pages.css';

/** All four projects as tall render cards, after the Contents page of the PDF (p.4). */
export default function ProjectsIndex() {
  useEffect(() => { document.title = `Projects: ${profile.name}`; }, []);
  return (
    <div className="container page">
      <header className="page__head">
        <p className="eyebrow">Projects</p>
        <h1 className="heading-xl">Contents</h1>
      </header>
      <ol className="contents">
        {projects.map((p) => (
          <li key={p.slug}>
            <Link to={`/projects/${p.slug}`} className="contents__card">
              <span className="contents__media">
                <Picture image={p.hero} sizes="(max-width: 600px) 100vw, (max-width: 1100px) 50vw, 25vw" className="contents__img" />
                <span className="contents__num" aria-hidden="true">{p.number}</span>
              </span>
              <span className="contents__title heading-md">{p.title}</span>
              <span className="contents__tagline">{p.tagline}</span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
}
