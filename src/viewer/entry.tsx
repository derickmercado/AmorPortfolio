import type { ReactNode } from 'react';
import type { Project } from '../content/types';
import type { ViewerConfig } from './types';
import Viewer from './Viewer';
import { houseViewer } from './house/config';
import { rioViewer } from './rio/config';
import { coffeeViewer } from './coffee/config';
import { bgcViewer } from './bgc/config';

/** Lazy-loaded entry: everything that pulls in three.js lives behind this import. */
const configs: Record<string, ViewerConfig> = {
  [houseViewer.slug]: houseViewer,
  [rioViewer.slug]: rioViewer,
  [coffeeViewer.slug]: coffeeViewer,
  [bgcViewer.slug]: bgcViewer,
};

export default function ViewerEntry({ project, glb, extraControls }: { project: Project; glb: boolean; extraControls?: ReactNode }) {
  const config = configs[project.slug];
  if (!config) return null;
  return <Viewer project={project} config={config} glb={glb} extraControls={extraControls} />;
}
