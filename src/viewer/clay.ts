import { useEffect, useMemo } from 'react';
import type { Plane } from 'three';
import { massingMaterial, type Look } from './materials';

/** Neutral clay palette shared by the simplified massing models. */
export const CLAY: Record<string, Look> = {
  wall: { color: '#efedea' },
  light: { color: '#f6f4f1' },
  base: { color: '#e4e1dc' },
  roof: { color: '#dcd8d1' },
  dark: { color: '#bdb9b2' },
  timber: { color: '#cfc2b0', roughness: 0.8 },
  glass: { color: '#b7c0c5', roughness: 0.1, metalness: 0.1, opacity: 0.55 },
  rail: { color: '#c9d3d8', roughness: 0.05, metalness: 0.1, opacity: 0.3 },
  paving: { color: '#dedad2', roughness: 0.95 },
  road: { color: '#9a9c9c', roughness: 0.9 },
  grass: { color: '#b4bc9f', roughness: 1 },
};

/** One material per palette entry, rebuilt when the clipping planes change. */
export function useClay(clippingPlanes: Plane[], palette: Record<string, Look> = CLAY) {
  const mats = useMemo(() => {
    const out: Record<string, ReturnType<typeof massingMaterial>> = {};
    for (const [k, v] of Object.entries(palette)) out[k] = massingMaterial(v, clippingPlanes);
    return out;
  }, [clippingPlanes, palette]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return mats;
}
