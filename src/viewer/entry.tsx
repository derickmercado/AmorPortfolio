import type { ReactNode } from 'react';
import type { Project } from '../content/types';
import type { ViewerConfig } from './types';
import Viewer from './Viewer';
import { houseViewer } from './house/config';
import { rioViewer } from './rio/config';
import { coffeeViewer } from './coffee/config';
import { bgcViewer } from './bgc/config';

/** Lazy-loaded entry: everything that pulls in three.js lives behind this import. */
const configs: Record<string, ViewerConfig> = Object.fromEntries([houseViewer, rioViewer, coffeeViewer, bgcViewer].map((c) => [c.slug, c]));

export default function ViewerEntry({ project, heroSwitch, onExit }: { project: Project; heroSwitch?: ReactNode; onExit: () => void }) {
  const config = configs[project.slug];
  return config ? <Viewer project={project} config={config} heroSwitch={heroSwitch} onExit={onExit} /> : null;
}
