import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import type { Project } from '../content/types';
import { Picture } from './Picture';
import { ArrowDown, Cube, Image } from './Icons';
import { glbExists, hasWebGL, viewerSlugs } from '../viewer/support';

const ViewerEntry = lazy(() => import('../viewer/entry'));
const preloadViewer = () => import('../viewer/entry');

class ViewerBoundary extends Component<{ onError: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/**
 * Top of every project page. With a GLB the 3D viewer opens first; without one
 * her render is the hero and the simplified massing model is one click away.
 * Falls back to the render when WebGL is missing or the viewer fails.
 */
export function ProjectHero({ project }: { project: Project }) {
  const canView = viewerSlugs.has(project.slug) && hasWebGL();
  const [glb, setGlb] = useState(false);
  const [mode, setMode] = useState<'render' | '3d'>('render');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setMode('render');
    setFailed(false);
    if (!canView) return;
    let live = true;
    glbExists(project.model.glb).then((ok) => { if (live && ok) { setGlb(true); setMode('3d'); } });
    return () => { live = false; };
  }, [project.slug, project.model.glb, canView]);

  const show = (m: 'render' | '3d') => {
    const y = window.scrollY;
    setMode(m);
    requestAnimationFrame(() => window.scrollTo({ top: y, behavior: 'instant' }));
  };

  const switcher = canView && !failed && (
    <div className="hero-switch" role="group" aria-label="Top view">
      <button aria-pressed={mode === 'render'} onClick={() => show('render')}><Image /> Render</button>
      <button aria-pressed={mode === '3d'} onClick={() => show('3d')} onPointerEnter={preloadViewer} onFocus={preloadViewer}>
        <Cube /> 3D model
      </button>
    </div>
  );

  return (
    <header className={`project-hero${mode === '3d' ? ' project-hero--3d' : ''}`}>
      {mode === '3d' && !failed ? (
        <>
        <h1 className="visually-hidden">{project.title}</h1>
        <ViewerBoundary onError={() => { setFailed(true); setMode('render'); }}>
          <Suspense fallback={<div className="viewer-fallback" role="status">Loading 3D model…</div>}>
            <ViewerEntry project={project} glb={glb} extraControls={switcher} />
          </Suspense>
        </ViewerBoundary>
        </>
      ) : (
        <>
          <div className="project-hero__media">
            <Picture image={project.hero} sizes="100vw" className="project-hero__img" eager />
          </div>
          <div className="project-hero__scrim" />
          {switcher && <div className="project-hero__switch">{switcher}</div>}
          <div className="project-hero__text">
            <p className="eyebrow project-hero__eyebrow">Project 0{project.number}</p>
            <h1 className="heading-xl">{project.title}</h1>
            <p className="project-hero__tagline">{project.tagline}</p>
            {failed && <p className="project-hero__note">The 3D model could not be shown on this device, so her render is shown instead.</p>}
            <div className="project-hero__actions">
              {canView && !failed && (
                <button className="btn btn--light" onClick={() => show('3d')} onPointerEnter={preloadViewer} onFocus={preloadViewer}>
                  <Cube /> Explore the 3D massing model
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
