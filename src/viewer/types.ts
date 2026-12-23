import type { ComponentType } from 'react';
import type { Plane } from 'three';
import type { GuideData } from './tourPath';

export type Vec3 = [number, number, number];

export interface CameraView { id: string; label: string; position: Vec3; target: Vec3 }

/** A labelled point on the model. Every value is as printed on the drawings. */
export interface InfoPoint {
  id: string;
  position: Vec3;
  title: string;
  value?: string;
  source: string;
  /** Where the camera goes when the point is chosen (default: nearer to it, from the side the camera is on). */
  view?: { position: Vec3; target: Vec3 };
}

export interface SectionMode {
  id: string;
  label: string;
  note: string;
  /** Axis the plane moves along; the part beyond `value` is removed. */
  axis: 'x' | 'y' | 'z';
  min: number;
  max: number;
  initial: number;
  position: Vec3;
  target: Vec3;
}

export interface ModelProps {
  finish: string;
  clippingPlanes: Plane[];
  /** 0 assembled, 1 separated (coffee shop modules). */
  apart: number;
  /** Tell the scene that the model moved, so the shadow is drawn again. */
  onMove: () => void;
}
export interface SiteProps { quality: 'high' | 'low' }

/** A place to walk from: where your eyes are and what you look at. */
export interface WalkPlace {
  id: string; label: string; position: Vec3; look: Vec3;
  /** Where you count as being in this place: [x, floor height, z, radius]. */
  zone: [number, number, number, number];
}

export interface ViewerConfig {
  slug: string;
  /** Path of the full model; without one, `Massing` draws the simplified model. */
  model?: string;
  /** The first view is the one the model opens on. */
  views: CameraView[];
  points?: InfoPoint[];
  finishes?: { id: string; label: string }[];
  sections?: SectionMode[];
  modules?: { note: string; position: Vec3; target: Vec3 };
  ride?: { path: Vec3[]; seconds: number; stops: { label: string; t: number }[]; note: string };
  /** Guided tour: stops in order, with routes checked clear of walls and trees. */
  guide?: GuideData;
  walk?: { places: WalkPlace[] };
  /** Half-size of the area the sun's shadow covers, in metres, and its centre. */
  shadowExtent: number;
  centre: Vec3;
  minDistance: number;
  maxDistance: number;
  Massing?: ComponentType<ModelProps>;
  /** Ground, roads and planting round the model. */
  Site: ComponentType<SiteProps>;
  /** What a simplified model is based on. */
  note?: string;
}
