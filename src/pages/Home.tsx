import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { profile } from '../content/profile';
import { projects } from '../content/projects';
import { Picture } from '../components/Picture';
import { ArrowLeft, ArrowRight } from '../components/Icons';
import './home.css';

/** Home: the four projects as full-screen renders, moved through with the arrows, keys or a swipe. */
export function Home() {
  const [index, setIndex] = useState(0);
  const count = projects.length;
  const project = projects[index];
  const go = useCallback((step: number) => setIndex((i) => (i + step + count) % count), [count]);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  // Only fetch a render once its slide has been shown.
  const [seen, setSeen] = useState<Set<number>>(() => new Set([0]));
  useEffect(() => { setSeen((s) => (s.has(index) ? s : new Set(s).add(index))); }, [index]);

  useEffect(() => {
    document.title = `${profile.name}: Architecture Portfolio`;
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, [contenteditable]')) return;
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  return (
    <section
      className="home"
      aria-roledescription="carousel"
      aria-label="Projects"
      onPointerDown={(e) => { if (e.pointerType === 'touch') swipe.current = { x: e.clientX, y: e.clientY }; }}
      onPointerUp={(e) => {
        const s = swipe.current;
        swipe.current = null;
        if (!s) return;
        const dx = e.clientX - s.x, dy = e.clientY - s.y;
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(dx < 0 ? 1 : -1);
      }}
    >
      <div className="home__stage">
        {projects.map((p, i) => (
          <div key={p.slug} className={`home__slide${i === index ? ' is-active' : ''}`} aria-hidden={i !== index} inert={i !== index}>
            {seen.has(i) && <Picture image={p.hero} sizes="100vw" className="home__img" eager={i === 0} />}
          </div>
        ))}
        <div className="home__scrim" />
      </div>

      <div className="home__overlay">
        <div className="home__intro">
          <h1 className="heading-xl home__name">{profile.name}</h1>
          <p className="home__role">Architecture portfolio · {profile.location}</p>
        </div>

        <div className="home__bar">
          <div className="home__project" aria-live="polite" aria-atomic="true">
            <span className="home__count">
              <span className="visually-hidden">Project </span>0{project.number}
              <span aria-hidden="true"> / </span><span className="visually-hidden"> of </span>0{count}
            </span>
            <h2 className="heading-md home__title">{project.title}</h2>
            <p className="home__tagline">{project.tagline}</p>
          </div>

          <div className="home__controls">
            <button className="icon-btn" onClick={() => go(-1)} aria-label={`Previous project: ${projects[(index - 1 + count) % count].title}`}>
              <ArrowLeft />
            </button>
            <button className="icon-btn" onClick={() => go(1)} aria-label={`Next project: ${projects[(index + 1) % count].title}`}>
              <ArrowRight />
            </button>
            <Link className="btn btn--light" to={`/projects/${project.slug}`}>
              Explore<span className="visually-hidden"> {project.title}</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
