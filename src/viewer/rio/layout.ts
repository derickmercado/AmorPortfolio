import { exposedRuns, unionOutline, type Circle } from './geom';

/**
 * Rio Verde's Center layout (metres). Frame: the linear park runs x 0→221 along
 * Alcalde Jose (z 0→45), A. Mabini Street at x < 0, F. Concepcion at z < 0.
 *
 * The visitor's center is traced from her floor plan (p.11, scale 1:100): three
 * overlapping circles — the administrative wing, the reception lobe and the
 * exhibition drum. Their size comes from the arc dimensions printed round the plan
 * (11400, 6780, 4960, 8150, 4850 and 2900 around the administrative wing), which put
 * the drawing at about 21 mm per pixel of her export; positions and radii are read
 * off the plan at that scale. Heights are estimated from her sections (p.12).
 */

export interface Drum extends Circle { core?: number }

const S = 0.021; // metres per pixel of her floor plan export
const A0 = { x: 18, z: -25 }; // administrative wing centre on site
const fromPlan = (px: number, py: number) => ({ x: A0.x + (px - 630) * S, z: A0.z + (py - 520) * S });

export const VISITOR: { admin: Drum; lobby: Drum; exhibit: Drum } = {
  admin: { ...fromPlan(630, 520), r: 358 * S, core: 60 * S },   // offices ring round a planted court
  lobby: { ...fromPlan(1180, 515), r: 220 * S },                // reception / information desk
  exhibit: { ...fromPlan(1445, 830), r: 345 * S, core: 95 * S }, // exhibition, charging station, lounge
};
export const BATH: Drum[] = [
  { x: 52, z: 19.5, r: 4.6, core: 1.4 },       // female toilet
  { x: 63.5, z: 27, r: 4.6, core: 1.4 },       // male toilet, PWD and utility rooms
];

export const FLOOR = 0.3, WALL_H = 4.2, DECK = 0.3, RAIL = 1.1, CANOPY_Y = 7.4, MIDDLE_H = 2.4;
export const DECK_TOP = WALL_H + DECK;

const { admin, lobby, exhibit } = VISITOR;
export const CIRCLES: Circle[] = [admin, lobby, exhibit];
export const RUNS = CIRCLES.map((_, i) => exposedRuns(CIRCLES, i));
export const OUTLINE = unionOutline(CIRCLES, lobby);

/** The reception lobe's street-side arc, between the two pinches: the glazed entrance (plan p.11). */
export const ENTRANCE = (() => {
  const run = RUNS[1].find(([a0, a1]) => Math.sin((a0 + a1) / 2) > 0)!;
  const mid = (run[0] + run[1]) / 2;
  const door = 1.8 / lobby.r / 2; // half the door opening, in radians
  return {
    run, mid, door,
    point: { x: lobby.x + Math.cos(mid) * lobby.r, z: lobby.z + Math.sin(mid) * lobby.r },
    out: { x: Math.cos(mid), z: Math.sin(mid) },
  };
})();

/** External stair round the exhibition drum: bottom near the street, top on the east (roof deck plan p.11, right elevation p.13). */
export const STAIR = { bottom: 0.95, top: -0.1, ri: exhibit.r + 0.2, width: 1.4, landing: 0.2, steps: 26 };
export const stairHeight = (a: number) => Math.min(1, Math.max(0, (STAIR.bottom - a) / (STAIR.bottom - STAIR.top))) * DECK_TOP;

/** Point at polar (r, angle) round a drum, at height y. */
export const polar = (d: { x: number; z: number }, r: number, a: number, y = 0): [number, number, number] => [d.x + Math.cos(a) * r, y, d.z + Math.sin(a) * r];
export const deg = (d: number) => (d * Math.PI) / 180;
