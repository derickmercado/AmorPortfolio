import { useEffect, useMemo } from 'react';
import { DoubleSide, MeshStandardMaterial, type Material, type MeshStandardMaterialParameters, type Plane } from 'three';
import { massingMaterial, type Look } from '../materials';
import { CLAY } from '../clay';
import { asphalt, concrete, deckStone, grass, paving, signTexture, timberSlats, woodPlanks } from '../textures';

/**
 * Two looks for Rio Verde's Center:
 *  - "clay": the neutral white massing model;
 *  - "original" (As rendered): materials read off her renders on PDF pp. 5, 10, 13–15 —
 *    vertical timber cladding, black-framed glazing, a dark deck band, terracotta canopy
 *    rings with timber soffits, glass rails, a stone roof deck and orange café chairs.
 * Colours and patterns are approximations; nothing here is a measured specification.
 */
export type RioPart =
  | 'cladding' | 'glass' | 'mullion' | 'fascia' | 'deck' | 'floor' | 'rail' | 'handrail'
  | 'canopy' | 'soffit' | 'post' | 'stair' | 'middle' | 'planter' | 'chair' | 'tableTop' | 'tableLeg'
  | 'bathWall' | 'bathBase' | 'bathRoof';

const clayLooks: Record<RioPart, Look> = {
  cladding: CLAY.wall, glass: CLAY.glass, mullion: CLAY.dark, fascia: CLAY.wall, deck: CLAY.wall, floor: CLAY.base,
  rail: CLAY.rail, handrail: CLAY.light, canopy: CLAY.roof, soffit: CLAY.roof, post: CLAY.light, stair: CLAY.wall,
  middle: CLAY.light, planter: CLAY.base, chair: CLAY.light, tableTop: CLAY.light, tableLeg: CLAY.dark,
  bathWall: CLAY.wall, bathBase: CLAY.base, bathRoof: CLAY.roof,
};

function realLooks(): Record<RioPart, Look> {
  return {
    cladding: { color: '#ffffff', roughness: 0.75, map: timberSlats([24, 2]) },
    glass: { color: '#4a5a60', roughness: 0.04, metalness: 0.85, opacity: 0.42, envMapIntensity: 1.6 },
    mullion: { color: '#1b1d1f', roughness: 0.45, metalness: 0.4 },
    fascia: { color: '#2a2a2b', roughness: 0.6 },
    deck: { color: '#ffffff', roughness: 0.9, map: concrete([6, 1]) },
    floor: { color: '#ffffff', roughness: 0.9, map: deckStone([3, 3]) },
    rail: { color: '#c7d6dc', roughness: 0.03, metalness: 0.3, opacity: 0.28, envMapIntensity: 1.4 },
    handrail: { color: '#2b2c2e', roughness: 0.4, metalness: 0.6 },
    canopy: { color: '#9a5c3c', roughness: 0.7 },
    soffit: { color: '#ffffff', roughness: 0.7, map: woodPlanks([4, 4]) },
    post: { color: '#f2f1ee', roughness: 0.5 },
    stair: { color: '#ffffff', roughness: 0.85, map: concrete([2, 1]) },
    middle: { color: '#ffffff', roughness: 0.75, map: timberSlats([8, 1]) },
    planter: { color: '#b9b2a8', roughness: 0.95, map: concrete([3, 1]) },
    chair: { color: '#c8743a', roughness: 0.55 },
    tableTop: { color: '#d5dfe2', roughness: 0.05, metalness: 0.4, opacity: 0.55 },
    tableLeg: { color: '#2a2a2a', roughness: 0.5, metalness: 0.5 },
    bathWall: { color: '#ffffff', roughness: 0.75, map: timberSlats([10, 1]) },
    bathBase: { color: '#ffffff', roughness: 0.95, map: deckStone([4, 1]) },
    bathRoof: { color: '#efeeea', roughness: 0.8 },
  };
}

export function useRioMaterials(finish: string, clippingPlanes: Plane[]) {
  const real = finish !== 'clay';
  const mats = useMemo(() => {
    const looks = real ? realLooks() : clayLooks;
    const out = {} as Record<RioPart, Material>;
    (Object.keys(looks) as RioPart[]).forEach((k) => { out[k] = massingMaterial(looks[k], clippingPlanes); });
    return out;
  }, [real, clippingPlanes]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  return { mats, real };
}

/** Site surfaces for the realistic look. */
export function useRioSiteMaterials(real: boolean) {
  return useMemo(() => {
    if (!real) return null;
    const m = (look: MeshStandardMaterialParameters) => new MeshStandardMaterial({ roughness: 0.95, ...look });
    return {
      grass: m({ map: grass([90, 64]) }),
      paving: m({ map: paving([40, 8]) }),
      plaza: m({ map: paving([8, 6]) }),
      road: m({ map: asphalt([60, 2]), roughness: 0.85 }),
      roadSide: m({ map: asphalt([2, 30]), roughness: 0.85 }),
      white: m({ color: '#f3f3ee' }),
      pink: m({ color: '#d43f8d', roughness: 0.7 }),
      blue: m({ color: '#2f8fd0', roughness: 0.7 }),
      teal: m({ color: '#5fc6c9', roughness: 0.7 }),
      yellow: m({ color: '#e6cf3a', roughness: 0.7 }),
      kerb: m({ color: '#d9d5cd', roughness: 0.9 }),
      water: new MeshStandardMaterial({ color: '#5b7f8c', roughness: 0.08, metalness: 0.6 }),
      sign: new MeshStandardMaterial({ map: signTexture('RIO VERDE CENTER'), transparent: true, side: DoubleSide, roughness: 0.4, metalness: 0.3 }),
    };
  }, [real]);
}
