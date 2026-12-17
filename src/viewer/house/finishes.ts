import type { Look } from '../materials';
import type { Part } from './houseData';

type Scheme = Record<Part, Look>;

const glass: Look = { color: '#a9b6bd', roughness: 0.08, metalness: 0.2, opacity: 0.45 };
const railGlass: Look = { color: '#c9d3d8', roughness: 0.05, metalness: 0.1, opacity: 0.3 };

const clayBase = '#efedea';
const clay: Scheme = {
  wall: { color: clayBase }, interior: { color: '#f6f4f1' }, base: { color: '#e7e4df' }, slab: { color: clayBase },
  roof: { color: '#dcd8d1' }, soffit: { color: '#e3e0db' }, trim: { color: '#f7f6f4' },
  glass: { color: '#b7c0c5', roughness: 0.1, metalness: 0.1, opacity: 0.55 }, door: { color: '#dcd8d2' },
  stone: { color: '#e5e2dd' }, column: { color: clayBase }, rail: railGlass,
};

/** Colours read off her render on PDF page 23. Approximate. */
const asRendered: Scheme = {
  wall: { color: '#efe4d2', roughness: 0.9 }, interior: { color: '#f3ede4' }, base: { color: '#d8d0c4' },
  slab: { color: '#efe4d2' }, roof: { color: '#7a2e25', roughness: 0.7 }, soffit: { color: '#a36d45', roughness: 0.6 },
  trim: { color: '#f5efe6' }, glass: { ...glass, color: '#3a444b', opacity: 0.8 }, door: { color: '#8b5a35', roughness: 0.55 },
  stone: { color: '#b08e6a', roughness: 0.95 }, column: { color: '#efe4d2' }, rail: railGlass,
};

const studyWhite: Scheme = {
  ...asRendered,
  wall: { color: '#f8f8f6', roughness: 0.85 }, slab: { color: '#f8f8f6' }, column: { color: '#f8f8f6' },
  roof: { color: '#3b3e42', roughness: 0.6 }, soffit: { color: '#dad6ce' }, stone: { color: '#ecebe7' },
  door: { color: '#363636' },
};

const studyTimber: Scheme = {
  ...asRendered,
  wall: { color: '#9a6a45', roughness: 0.7 }, slab: { color: '#e9e5de' }, column: { color: '#2f3134' },
  roof: { color: '#2f3134', roughness: 0.6 }, soffit: { color: '#9a6a45' }, stone: { color: '#5f5f5f' },
  trim: { color: '#2f3134' }, door: { color: '#2f3134' },
};

const studyConcrete: Scheme = {
  ...asRendered,
  wall: { color: '#a9a6a0', roughness: 0.95 }, slab: { color: '#a9a6a0' }, column: { color: '#a9a6a0' },
  roof: { color: '#4a4b4d', roughness: 0.75 }, soffit: { color: '#bdb9b1' }, stone: { color: '#8e8b85' },
  trim: { color: '#8e8b85' }, door: { color: '#5b3f2c' },
};

export const houseFinishes: Record<string, Scheme> = {
  clay,
  original: asRendered,
  'study-white': studyWhite,
  'study-timber': studyTimber,
  'study-concrete': studyConcrete,
};
