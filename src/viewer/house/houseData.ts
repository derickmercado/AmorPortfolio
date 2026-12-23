/**
 * Simplified model of the Two-Storey Residence, in metres, read off the plans, sections and elevations
 * (PDF pp. 24-26).
 *
 * Frame: x runs left to right along the road (grid 1 = 0 = left property line), z runs rear to front
 * (rear property line = 0, road property line = 15), y is up (NGL = 0).
 *
 * Printed values: lot 20000 x 15000; grid 1-2 = 2500, 2-4 = 11500; rear setback 2000, A to front wall 8500,
 * front setback 4500; NGL 0, F.F.L +600, ground FCL +3200, second F.F.L +3700, second FCL +6300, top of
 * the beam +6500, roof apex +8300; balconies 1800 and 1500 deep. Everything else (openings, inner walls,
 * steps) is measured off the plans at their printed scale. Heights of the front and right openings are
 * measured off those two elevations; there is no rear or left elevation, so those windows take their
 * head heights from the front (2.7 m and 5.8 m) and the bathroom ones from the cross section.
 */

export type Part = 'wall' | 'interior' | 'base' | 'slab' | 'roof' | 'soffit' | 'trim' | 'glass' | 'door' | 'stone' | 'column' | 'rail';
/** [x0, y0, z0, x1, y1, z1] */
export type Box = [number, number, number, number, number, number];

export const LEVEL = { ngl: 0, ffl: 0.6, groundFcl: 3.2, secondFfl: 3.7, secondFcl: 6.3, beam: 6.5, apex: 8.3 };
const { ffl: F, groundFcl: C1, secondFfl: S, secondFcl: C2, beam: B } = LEVEL;

/** An opening along a wall: from, to, sill, head, and how it is glazed (columns x rows of panes) or filled. */
type Opening = { a: number; b: number; y0: number; y1: number; panes?: [number, number]; door?: boolean; open?: boolean };
interface Wall { along: 'x' | 'z'; at: number; from: number; to: number; y0: number; y1: number; t?: number; part?: Part; ops?: Opening[] }

const w = (a: number, b: number, y0: number, y1: number, cols = 1, rows = 1): Opening => ({ a, b, y0, y1, panes: [cols, rows] });
const door = (a: number, b: number, y0: number, h = 2.1): Opening => ({ a, b, y0, y1: y0 + h, door: true });
const gap = (a: number, b: number, y0: number, h = 2.1): Opening => ({ a, b, y0, y1: y0 + h, open: true });

const T = 0.15, HEAD = 2.7, HEAD2 = 5.8;
const WALLS: Wall[] = [
  // rear wall, grid A
  { along: 'x', at: 2.075, from: 2.5, to: 14, y0: F, y1: S, ops: [
    door(2.75, 3.45, F), w(3.63, 4.32, 1.5, HEAD, 2), w(4.79, 5.47, 2.1, HEAD), w(6.57, 7.98, 1.6, HEAD, 2), door(9.14, 9.93, F), w(10.49, 13.3, 1.5, HEAD, 4)] },
  { along: 'x', at: 2.075, from: 2.5, to: 14, y0: S, y1: B, ops: [
    w(3.43, 4.02, 5.3, HEAD2), w(4.59, 5.19, 5.3, HEAD2), w(6.25, 6.86, 5.3, HEAD2), w(8.59, 10.39, 4.6, HEAD2, 3), w(11.46, 13.26, 4.6, HEAD2, 3)] },
  // left wall, grid 2
  { along: 'z', at: 2.575, from: 2.15, to: 9.62, y0: F, y1: S, ops: [w(7.12, 8.7, 1.5, HEAD, 2)] },
  { along: 'z', at: 2.575, from: 2.15, to: 10.35, y0: S, y1: B, ops: [w(5.42, 6.09, 4.6, HEAD2), w(9.65, 10.35, 4.6, HEAD2)] },
  // right wall, grid 4: sliding doors to the lanai, and the tall glazing that turns the corner
  { along: 'z', at: 13.925, from: 2.15, to: 10.5, y0: F, y1: B, ops: [w(2.86, 5.43, F, HEAD, 4), w(7.86, 10.5, 0.74, 5.6, 4, 4)] },
  // front wall: stair window, entrance, corner glazing
  { along: 'x', at: 10.425, from: 8.17, to: 13.85, y0: F, y1: B, ops: [w(8.32, 10.1, 1.0, 5.64, 3, 4), door(10.82, 12.44, F), w(12.72, 13.85, 0.74, 5.6, 2, 4)] },
  // front of the master bedroom, sliding doors to the balcony
  { along: 'x', at: 10.425, from: 2.5, to: 8.17, y0: S, y1: B, ops: [w(3.32, 6.12, S, HEAD2, 4)] },
  // guest room wall behind the carport, grid C, and the stone-clad piece beside the entrance
  { along: 'x', at: 9.545, from: 2.65, to: 6.7, y0: F, y1: C1 },
  { along: 'x', at: 9.545, from: 6.7, to: 8.17, y0: F, y1: C1, part: 'stone', ops: [w(7.17, 7.87, 2.0, 2.58)] },
  { along: 'z', at: 6.775, from: 9.62, to: 12.56, y0: 0, y1: C1, part: 'stone' },   // side of the carport
  { along: 'z', at: 0.1, from: 9.62, to: 15, y0: 0, y1: C1, t: 0.2 },               // carport wall on the property line

  // ground floor rooms
  { along: 'z', at: 5.725, from: 2.15, to: 6.19, y0: F, y1: C1, part: 'interior', ops: [gap(5.35, 6.15, F)] },
  { along: 'x', at: 5.235, from: 2.65, to: 5.65, y0: F, y1: C1, part: 'interior' },
  { along: 'z', at: 4.575, from: 2.15, to: 3.79, y0: F, y1: C1, part: 'interior', ops: [gap(2.97, 3.55, F)] },
  { along: 'x', at: 3.715, from: 4.65, to: 5.65, y0: F, y1: C1, part: 'interior' },
  { along: 'x', at: 6.27, from: 5.65, to: 8.32, y0: F, y1: C1, part: 'interior', ops: [gap(7.4, 8.0, F)] },
  { along: 'z', at: 6.585, from: 6.35, to: 7.65, y0: F, y1: C1, part: 'interior' },
  { along: 'x', at: 7.725, from: 6.07, to: 8.17, y0: F, y1: C1, part: 'interior' },
  { along: 'z', at: 6.145, from: 7.8, to: 9.47, y0: F, y1: C1, part: 'interior', ops: [gap(8.63, 9.36, F)] },
  { along: 'z', at: 8.245, from: 6.35, to: 10.35, y0: F, y1: C1, part: 'interior' },
  // second floor rooms
  { along: 'x', at: 5.24, from: 2.65, to: 7.31, y0: S, y1: C2, part: 'interior', ops: [gap(4.03, 4.84, S)] },
  { along: 'z', at: 5.725, from: 2.15, to: 5.16, y0: S, y1: C2, part: 'interior' },
  { along: 'z', at: 7.38, from: 2.15, to: 6.6, y0: S, y1: C2, part: 'interior', ops: [gap(4.37, 5.06, S), gap(5.42, 6.2, S)] },
  { along: 'x', at: 4.175, from: 7.45, to: 8.5, y0: S, y1: C2, part: 'interior' },
  { along: 'z', at: 8.43, from: 4.25, to: 5.16, y0: S, y1: C2, part: 'interior' },
  { along: 'x', at: 5.24, from: 8.36, to: 13.85, y0: S, y1: C2, part: 'interior', ops: [gap(8.61, 9.4, S), gap(12.96, 13.74, S)] },
  { along: 'z', at: 10.925, from: 2.15, to: 5.16, y0: S, y1: C2, part: 'interior' },
  { along: 'x', at: 6.6, from: 7.31, to: 8.17, y0: S, y1: C2, part: 'interior' },
  { along: 'z', at: 8.245, from: 6.13, to: 10.35, y0: S, y1: C2, part: 'interior' },
];
// the door from the hallway to the side balcony stands above the sliding doors in the same wall
WALLS[4].ops!.push(door(5.42, 6.13, S));

/** Turn a wall and its openings into solid pieces, panes, frames and door leaves. */
function build(wall: Wall, out: Record<Part, Box[]>) {
  const { along, at, from, to, y0, y1, t = T, part = 'wall', ops = [] } = wall;
  const box = (a: number, b: number, lo: number, hi: number, th = t, shift = 0): Box => (along === 'x'
    ? [a, lo, at + shift - th / 2, b, hi, at + shift + th / 2]
    : [at + shift - th / 2, lo, a, at + shift + th / 2, hi, b]);
  // vertical strips between every edge along the wall; in each strip, what is left above, below and between openings
  const cuts = [...new Set([from, to, ...ops.flatMap((o) => [o.a, o.b])])].sort((p, q) => p - q);
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [a, b] = [cuts[i], cuts[i + 1]], mid = (a + b) / 2;
    let y = y0;
    for (const o of ops.filter((q) => q.a < mid && q.b > mid).sort((p, q) => p.y0 - q.y0)) { if (o.y0 > y) out[part].push(box(a, b, y, o.y0)); y = o.y1; }
    if (y < y1) out[part].push(box(a, b, y, y1));
  }
  for (const o of ops) {
    if (o.open) continue;
    if (o.door) { out.door.push(box(o.a + 0.04, o.b - 0.04, o.y0, o.y1 - 0.04, 0.05)); continue; }
    const [cols, rows] = o.panes!, f = 0.05;
    out.glass.push(box(o.a, o.b, o.y0, o.y1, 0.02));
    for (let c = 0; c <= cols; c++) { const u = Math.min(o.b - f / 2, Math.max(o.a + f / 2, o.a + ((o.b - o.a) * c) / cols)); out.trim.push(box(u - f / 2, u + f / 2, o.y0, o.y1, 0.09)); }
    for (let r = 0; r <= rows; r++) { const u = Math.min(o.y1 - f / 2, Math.max(o.y0 + f / 2, o.y0 + ((o.y1 - o.y0) * r) / rows)); out.trim.push(box(o.a, o.b, u - f / 2, u + f / 2, 0.09)); }
  }
}

/** Glass balustrade with a dark rail, 900 high (front elevation). */
const rails: Array<[number, number, number, number]> = [
  [2.5, 12.27, 6.8, 12.27], [2.52, 10.5, 2.52, 12.27], [6.78, 10.5, 6.78, 12.27],     // front balcony
  [14, 6.79, 15.5, 6.79], [15.47, 2, 15.47, 6.79], [14, 2.03, 15.5, 2.03],             // side balcony
  [9.44, 6.79, 13.85, 6.79], [9.44, 6.79, 9.44, 9.3],                                   // over the living area, and down the stair
];

export const boxes: Record<Part, Box[]> = (() => {
  const out: Record<Part, Box[]> = {
    wall: [], stone: [], interior: [], glass: [], door: [], trim: [], rail: [], roof: [], soffit: [],
    base: [
      [2.5, 0, 2, 14, F, 10.5],                                   // house plinth to +600
      [6.85, 0, 10.5, 15.02, F, 11.49], [14, 0, 6.28, 15.02, F, 10.5],   // porch, turning the corner to the lanai
      // three steps wrapping the corner
      ...[1, 2, 3].flatMap((k): Box[] => { const e = 0.355 * k, h = F - 0.15 * k; return [[6.85, 0, 11.49 + e - 0.355, 15.02 + e, h, 11.49 + e], [15.02 + e - 0.355, 0, 9.66, 15.02 + e, h, 11.49 + e - 0.355]]; }),
      [14, 0, 2, 16, F, 6.28],                                     // lanai
      [2.5, 0, 0.02, 10.06, 0.4, 2], [10.06, 0, 0.02, 10.41, 0.27, 2], [10.41, 0, 0.02, 10.77, 0.13, 2],   // service area and its steps
      ...[12.62, 13.25, 13.88, 14.45].map((z): Box => [12.72, 0, z, 14.55, 0.05, z + 0.5]),   // stepping stones
    ],
    slab: [
      [2.65, C1, 2.15, 13.85, S, 6.82], [2.65, C1, 6.82, 8.17, S, 10.35],   // second floor, open over the living area and the stair
      [2.5, C1, 9.62, 8.17, S, 10.35],                             // overhang above the entrance side
      [0, C1, 9.62, 6.85, 3.475, 15], [2.5, 3.475, 10.5, 6.8, S, 12.3],     // carport roof and the balcony on it
      [14, C1 + 0.2, 2, 15.5, S, 6.82],                            // side balcony
    ],
    column: [[0, 0, 14.6, 0.25, C1, 15], [6.1, 0, 14.6, 6.36, C1, 15]],
  };
  WALLS.forEach((q) => build(q, out));
  for (const [x0, z0, x1, z1] of rails) {
    const across = x0 === x1, g = 0.012, r = 0.03;
    out.rail.push(across ? [x0 - g, S + 0.05, z0, x0 + g, S + 0.86, z1] : [x0, S + 0.05, z0 - g, x1, S + 0.86, z0 + g]);
    out.trim.push(across ? [x0 - r, S + 0.85, z0, x0 + r, S + 0.9, z1] : [x0, S + 0.85, z0 - r, x1, S + 0.9, z0 + r]);
  }
  // stair in two flights round a landing at the front window (ground plan; cross section thru A)
  const land = 1.9;
  for (let i = 0; i < 7; i++) { const z = 7.2 + i * 0.3, y = F + ((land - F) / 8) * (i + 1); out.interior.push([9.48, F, z, 10.5, y, z + 0.3]); }
  out.interior.push([8.32, land - 0.18, 9.3, 10.5, land, 10.35]);
  for (let i = 0; i < 8; i++) { const z = 9.3 - i * 0.31, y = land + ((S - land) / 9) * (i + 1); out.interior.push([8.32, y - 0.34, z - 0.31, 9.4, y, z]); }
  return out;
})();

/** Hip roof: eave rectangle 800 beyond the walls at the top of the beam (+6500), apex +8300. */
export const roof = { x0: 1.7, x1: 14.8, z0: 1.2, z1: 11.3, y0: C2, y: B, apex: LEVEL.apex };
export const siteCentre: [number, number, number] = [8.25, 3.6, 6.4];
/** Points of the house that trees must not hide. */
export const outline: Array<[number, number, number]> = [
  [2, 1, 2], [2, 1, 10.5], [14.5, 1, 2], [14.5, 1, 10.5], [2, 6.3, 1.5], [2, 6.3, 11], [14.5, 6.3, 1.5], [14.5, 6.3, 11],
  [8, 8, 6.3], [8, 3, 2], [8, 3, 10.5], [2.5, 3.5, 6], [14, 3.5, 6], [0.5, 2, 14], [6.5, 2, 14], [16, 0.5, 6],
];
