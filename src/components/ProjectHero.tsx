import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import type { Project } from '../content/types';
import { Picture } from './Picture';
import { ModelLoading } from './ModelLoading';
import { ArrowDown, Cube, Image } from './Icons';
import { hasWebGL } from '../viewer/support';

const loadViewer = () => import('../viewer/entry');
const ViewerEntry = lazy(loadViewer);

class ViewerBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Top of every project page: the render first, and the 3D viewer (code and model) only when asked for. */
export function ProjectHero({ project }: { project: Project }) {
  const [canView, setCanView] = useState(true);
  const [mode, setMode] = useState<'render' | '3d'>('render');
  const [failed, setFailed] = useState(false);

  useEffect(() => { setCanView(hasWebGL()); }, []);
  useEffect(() => { setMode('render'); setFailed(false); }, [project.slug]);

  const show = (m: 'render' | '3d') => {
    setMode(m);
    if (m === '3d') window.scrollTo({ top: 0, behavior: 'instant' });
    else requestAnimationFrame(() => document.getElementById('explore-3d')?.focus({ preventScroll: true }));
  };

  const heroSwitch = (
    <div className="hero-switch" role="group" aria-label="Hero view">
      <button aria-pressed={mode === 'render'} onClick={() => show('render')}><Image /> Render</button>
      <button aria-pressed={mode === '3d'} onClick={() => show('3d')}><Cube /> 3D</button>
    </div>
  );

  return (
    <header className={`project-hero project-hero--${project.slug}${mode === '3d' ? ' project-hero--3d' : ''}`}>
      {mode === '3d' && !failed ? (
        <>
          <h1 className="visually-hidden">{project.title}</h1>
          <ViewerBoundary onError={() => { setFailed(true); setMode('render'); }}>
            <Suspense fallback={<ModelLoading project={project} />}>
              <ViewerEntry project={project} heroSwitch={heroSwitch} onExit={() => show('render')} />
            </Suspense>
          </ViewerBoundary>
        </>
      ) : (
        <>
          <div className="project-hero__media">
            <Picture image={project.hero} sizes="100vw" className="project-hero__img" eager />
          </div>
          <div className="project-hero__scrim" />
          <div className="project-hero__text">
            <p className="eyebrow project-hero__eyebrow">Project 0{project.number}</p>
            <h1 className="heading-xl">{project.title}</h1>
            <p className="project-hero__tagline">{project.tagline}</p>
            {failed && <p className="project-hero__note">The 3D model could not be shown on this device, so the render is shown instead.</p>}
            <div className="project-hero__actions">
              {canView && !failed && (
                <button id="explore-3d" className="btn btn--light" onClick={() => show('3d')} onPointerEnter={() => { void loadViewer(); }} onFocus={() => { void loadViewer(); }}>
                  <Cube /> Explore in 3D
                </button>
              )}
              <a className="project-hero__cue" href="#overview">
                <ArrowDown /> <span>Scroll to the project</span>
              </a>
            </div>
          </div>
        </>
      )}
    </header>
  );
}
