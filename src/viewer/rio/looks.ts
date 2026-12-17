import { useEffect, useMemo } from 'react';
import { DoubleSide, MeshStandardMaterial, type Material, type MeshStandardMaterialParameters, type Plane } from 'three';
import { massingMaterial, type Look } from '../materials';
import { CLAY } from '../clay';
import { asphalt, concrete, deckStone, grass, greenWall, paving, posterTexture, signTexture, tiles, timberSlats } from '../textures';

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
  | 'bathWall' | 'bathBase' | 'bathRoof'
  // interiors (floor plan p.11, interior renders p.14)
  | 'plaster' | 'ceiling' | 'intFloor' | 'intTimber' | 'desk' | 'green' | 'pink' | 'fabric' | 'wood' | 'gold'
  | 'posterA' | 'posterB' | 'posterC' | 'soil' | 'white';

const clayLooks: Record<RioPart, Look> = {
  cladding: CLAY.wall, glass: CLAY.glass, mullion: CLAY.dark, fascia: CLAY.wall, deck: CLAY.wall, floor: CLAY.base,
  rail: CLAY.rail, handrail: CLAY.light, canopy: CLAY.roof, soffit: CLAY.roof, post: CLAY.light, stair: CLAY.wall,
  middle: CLAY.light, planter: CLAY.base, chair: CLAY.light, tableTop: CLAY.light, tableLeg: CLAY.dark,
  bathWall: CLAY.wall, bathBase: CLAY.base, bathRoof: CLAY.roof,
  plaster: CLAY.light, ceiling: CLAY.light, intFloor: CLAY.base, intTimber: CLAY.wall, desk: CLAY.light, green: CLAY.dark,
  pink: CLAY.wall, fabric: CLAY.dark, wood: CLAY.base, gold: CLAY.dark, posterA: CLAY.base, posterB: CLAY.base, posterC: CLAY.base,
  soil: CLAY.dark, white: CLAY.light,
};

function realLooks(): Record<RioPart, Look> {
  return {
    cladding: { color: '#ffffff', roughness: 0.75, map: timberSlats([0.55, 0.5]) },
    glass: { color: '#4a5a60', roughness: 0.04, metalness: 0.85, opacity: 0.42, envMapIntensity: 1.6 },
    mullion: { color: '#1b1d1f', roughness: 0.45, metalness: 0.4 },
    fascia: { color: '#2a2a2b', roughness: 0.6 },
    deck: { color: '#ffffff', roughness: 0.9, map: concrete([0.3, 0.3]) },
    floor: { color: '#ffffff', roughness: 0.6, map: tiles([0.3, 0.3], 34, 14, 80) },
    rail: { color: '#c7d6dc', roughness: 0.03, metalness: 0.3, opacity: 0.28, envMapIntensity: 1.4 },
    handrail: { color: '#2b2c2e', roughness: 0.4, metalness: 0.6 },
    canopy: { color: '#9a5c3c', roughness: 0.7 },
    soffit: { color: '#f4f2ee', roughness: 0.8 },
    post: { color: '#f2f1ee', roughness: 0.5 },
    stair: { color: '#f3f1ec', roughness: 0.8, map: concrete([0.5, 0.5]) },
    middle: { color: '#ffffff', roughness: 0.75, map: timberSlats([5, 1]) },
    planter: { color: '#ffffff', roughness: 0.95, map: deckStone([0.6, 0.6]) },
    chair: { color: '#b8733f', roughness: 0.55 },
    tableTop: { color: '#d5dfe2', roughness: 0.05, metalness: 0.4, opacity: 0.55 },
    tableLeg: { color: '#2a2a2a', roughness: 0.5, metalness: 0.5 },
    bathWall: { color: '#ffffff', roughness: 0.75, map: timberSlats([10, 1]) },
    bathBase: { color: '#ffffff', roughness: 0.95, map: deckStone([4, 1]) },
    bathRoof: { color: '#efeeea', roughness: 0.8 },
    plaster: { color: '#f3efe9', roughness: 0.9 },
    ceiling: { color: '#f7f5f1', roughness: 0.9 },
    intFloor: { color: '#ffffff', roughness: 0.35, map: tiles([0.42, 0.42], 30, 22, 86) },
    intTimber: { color: '#ffffff', roughness: 0.7, map: timberSlats([0.9, 0.5]) },
    desk: { color: '#f8f7f4', roughness: 0.25 },
    green: { color: '#ffffff', roughness: 0.95, map: greenWall([0.7, 0.7]) },
    pink: { color: '#e2a2a6', roughness: 0.8 },
    fabric: { color: '#4f6f8f', roughness: 0.95 },
    wood: { color: '#b07a4c', roughness: 0.6 },
    gold: { color: '#d1a75c', roughness: 0.3, metalness: 0.85 },
    posterA: { color: '#ffffff', roughness: 0.6, map: posterTexture(4, '#f2efe8', '#c0392b') },
    posterB: { color: '#ffffff', roughness: 0.6, map: posterTexture(7, '#2f6fa8', '#f4d35e') },
    posterC: { color: '#ffffff', roughness: 0.6, map: posterTexture(9, '#e8b23a', '#1f3b57') },
    soil: { color: '#4a3b2c', roughness: 1 },
    white: { color: '#f6f5f2', roughness: 0.5 },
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
      lamp: m({ color: '#3a3d40', roughness: 0.5, metalness: 0.6 }),
      water: new MeshStandardMaterial({ color: '#5b7f8c', roughness: 0.08, metalness: 0.6 }),
      sign: new MeshStandardMaterial({ map: signTexture('RIO VERDE CENTER'), transparent: true, side: DoubleSide, roughness: 0.4, metalness: 0.3 }),
    };
  }, [real]);
}
