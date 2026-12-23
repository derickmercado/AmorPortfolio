import type { Project } from '../content/types';
import { Picture } from './Picture';

/** The project's render, held on screen until its 3D model is ready, with real download progress when there is any. */
export function ModelLoading({ project, share, done = false }: { project: Project; share?: number; done?: boolean }) {
  return (
    <div className={`model-loading${done ? ' is-done' : ''}`} aria-hidden={done}>
      <Picture image={project.hero} sizes="100vw" eager decorative />
      <div className="model-loading__bar" role="status">
        <span>Loading 3D model{share !== undefined ? ` ${Math.round(share * 100)}%` : ''}</span>
        <i style={{ transform: `scaleX(${share ?? 0.1})` }} />
      </div>
    </div>
  );
}
