import type { Look } from '../materials';
import type { Part } from './houseData';

type Scheme = Record<Part, Look>;
const railGlass: Look = { color: '#c9d3d8', roughness: 0.05, metalness: 0.1, opacity: 0.3 };

const clay: Scheme = {
  wall: { color: '#efedea' }, interior: { color: '#f4f2ef' }, base: { color: '#e2dfda' }, slab: { color: '#eae7e3' },
  roof: { color: '#d9d5ce' }, soffit: { color: '#e3e0db' }, trim: { color: '#8f8b86' }, door: { color: '#cfcac3' },
  glass: { color: '#a9b6bd', roughness: 0.1, metalness: 0.1, opacity: 0.4 }, stone: { color: '#dedad4' }, column: { color: '#efedea' }, rail: railGlass,
};

/** Colours read off the render on PDF page 23. Approximate. */
const asRendered: Scheme = {
  wall: { color: '#ece2d3', roughness: 0.9 }, interior: { color: '#f0eae1' }, base: { color: '#cfc7ba' }, slab: { color: '#e8dfd1' },
  roof: { color: '#7d3029', roughness: 0.7 }, soffit: { color: '#a36d45', roughness: 0.6 }, trim: { color: '#2b2a29', roughness: 0.5 },
  glass: { color: '#56656d', roughness: 0.06, metalness: 0.3, opacity: 0.5 }, door: { color: '#7f4a2a', roughness: 0.55 },
  stone: { color: '#b3946f', roughness: 0.95 }, column: { color: '#ece2d3' }, rail: { ...railGlass, color: '#9fa9ae', opacity: 0.35 },
};

export const houseFinishes: Record<string, Scheme> = { clay, original: asRendered };
