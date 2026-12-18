import type { ComponentType } from 'react';
import type { Plane } from 'three';
import type { GuideData } from './tourPath';

export type Vec3 = [number, number, number];

export interface CameraView {
  id: string;
  label: string;
  position: Vec3;
  target: Vec3;
}

/** A clickable point on the model. Every value must come from the PDF. */
export interface InfoPoint {
  id: string;
  position: Vec3;
  title: string;
  value?: string;
  source: string;
  /** Where the camera goes when the point is chosen from the list (default: a view framed on the point). */
  view?: { position: Vec3; target: Vec3 };
}

export interface Finish {
  id: string;
  label: string;
  /** False for anything that is not her design: shown as "Material study". */
  original: boolean;
  note?: string;
}

export interface SectionMode {
  id: 'longitudinal' | 'cross' | 'plan';
  label: string;
  /** Axis the plane moves along; the part beyond `value` is removed. */
  axis: 'x' | 'y' | 'z';
  min: number;
  max: number;
  initial: number;
  /** View to move to when this cut is chosen. */
  view: string;
}

export interface ModelProps {
  finish: string;
  clippingPlanes: Plane[];
  /** State of the project's special feature: massing step index, or 0–1 module separation. */
  feature?: number;
}

/** Each project's special feature, shown as one extra toolbar tool. */
export type FeatureDef =
  | { kind: 'steps'; label: string; view: string; source: string }
  | { kind: 'modules'; label: string; view: string; note: string }
  | { kind: 'ride'; label: string; path: Vec3[]; duration: number; stops: { label: string; t: number }[]; note: string };

/** One clip of the walkthrough: the camera drifts slowly from `from` to `to`; clips cut from one to the next. */
export interface TourShot {
  id: string;
  label: string;
  /** Where the place is shown in her portfolio. */
  source: string;
  from: { position: Vec3; target: Vec3 };
  to: { position: Vec3; target: Vec3 };
  seconds?: number;
}

/** A place to jump to while exploring: where your eyes are and what you look at. */
export interface ExplorePlace {
  id: string;
  label: string;
  group: 'building' | 'park';
  position: Vec3;
  look: Vec3;
}

/** Free first-person exploring of her own model (replaces the walkthrough when it is shown). */
export interface ExploreDef {
  /** Place exploring starts from. */
  start: string;
  places: ExplorePlace[];
  /** Openings you can walk through although the model draws them closed: [x, z, radius]. */
  doors: Array<[number, number, number]>;
  note: string;
}

export interface ViewerConfig {
  slug: string;
  /** Drop a GLB here to replace the simplified massing model. */
  glb: string;
  views: CameraView[];
  /** Views used instead of `views` when her own model (GLB) is shown: her model is not placed
   *  exactly where the traced massing model is. */
  glbViews?: CameraView[];
  /** Information points used instead of `infoPoints` with her own model. */
  glbInfoPoints?: InfoPoint[];
  defaultView: string;
  infoPoints: InfoPoint[];
  finishes: Finish[];
  sections: SectionMode[];
  /** Half-size of the area the sun's shadow must cover, in metres. */
  shadowExtent: number;
  /** Where the sun's shadow is centred, in model coordinates. */
  centre: Vec3;
  minDistance: number;
  maxDistance: number;
  feature?: FeatureDef;
  /** Guided tour of her own model: stops in order, with routes checked clear of walls and trees. */
  guide?: GuideData;
  /** Slow walkthrough of the building's corners and rooms. */
  tour?: { label: string; note: string; glbNote?: string; shots: TourShot[]; glbShots?: TourShot[] };
  /** Free exploring with her own model; shown instead of the walkthrough. */
  explore?: ExploreDef;
  Massing: ComponentType<ModelProps>;
  /** Ground, roads and planting around the model. */
  Site: ComponentType<{ quality: 'high' | 'low'; finish?: string; glb?: boolean }>;
  /** Finish shown first (default: white clay). */
  defaultFinish?: string;
  massingNote: string;
}
