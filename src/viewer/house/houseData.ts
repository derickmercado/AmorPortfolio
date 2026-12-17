/**
 * Simplified massing of the Two-Storey Residence, in metres, built from PDF pages 24–26.
 *
 * Frame: x runs left→right along the road (grid 1 = 0 = left property line),
 * z runs rear→front (rear property line = 0, road property line = 15), y is up (NGL = 0).
 *
 * From the drawings (printed values):
 *   lot 20000 × 15000; grid 1–2 = 2500, grid 2–4 = 11500, grid 4 to property line = 6000
 *   rear setback 2000 (grid A), A–C = 8500 incl. 900 strip, front setback 4500
 *   NGL ±0, F.F.L +600, ground FCL +3200, second F.F.L +3700, second FCL +6300,
 *   top of the beam +6500, roof apex +8300, roof overall 13100 (right side elevation)
 * Positions of inner walls, openings and the carport are read off the plans by
 * proportion. No furniture or window detail. It is not her finished design.
 */

export type Part =
  | 'wall' | 'interior' | 'base' | 'slab' | 'roof' | 'soffit' | 'trim'
  | 'glass' | 'door' | 'stone' | 'column' | 'rail';

/** [x0, y0, z0, x1, y1, z1] */
export type Box = [number, number, number, number, number, number];

export const LEVEL = { ngl: 0, ffl: 0.6, groundFcl: 3.2, secondFfl: 3.7, secondFcl: 6.3, beam: 6.5, apex: 8.3 };
const G = { x1: 0, x2: 2.5, x4: 14, zA: 2, zB: 6.275, zC: 9.6, zFront: 10.5 };
const T = 0.15; // wall thickness

const wall = (x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, t = T): Box => {
  // a wall along x (z0 === z1) or along z (x0 === x1)
  if (z0 === z1) return [x0, y0, z0 - t / 2, x1, y1, z0 + t / 2];
  return [x0 - t / 2, y0, z0, x0 + t / 2, y1, z1];
};

const F = LEVEL.ffl, S = LEVEL.secondFfl, B = LEVEL.beam, C1 = LEVEL.groundFcl;

export const boxes: Record<Part, Box[]> = {
  base: [
    [G.x2, 0, G.zA, G.x4, F, G.zFront],            // house plinth to F.F.L +600
    [6.7, 0, G.zFront, 15, F, 12.6],               // porch
    [12.6, 0, 12.6, 14.5, 0.4, 13.4],              // steps
    [12.6, 0, 13.4, 14.5, 0.2, 14.2],
    [G.x4, 0, G.zA, 15.5, F, G.zB],                // lanai
  ],
  wall: [
    wall(G.x2, G.zA, G.x4, G.zA, F, B),            // rear (grid A)
    wall(G.x2, G.zA, G.x2, G.zC, F, B),            // left (grid 2)
    wall(G.x2, G.zC, G.x2, G.zFront, S, B),        // left, second floor master bedroom
    wall(G.x4, G.zA, G.x4, G.zFront, F, B),        // right (grid 4)
    wall(8.2, G.zFront, G.x4, G.zFront, F, B),     // front, stair + double-height living
    wall(G.x2, G.zFront, 8.2, G.zFront, S, B),     // front, master bedroom
    wall(G.x2, G.zC, 6.6, G.zC, F, C1),            // front, guest room (behind carport)
  ],
  stone: [[6.6, F, G.zC - T / 2, 8.2, S, G.zFront + T / 2]], // stone-clad pier by the entrance (render p.23)
  interior: [
    // ground floor
    wall(5.63, G.zA, 5.63, 5.3, F, C1, 0.1),
    wall(G.x2, 5.3, 5.63, 5.3, F, C1, 0.1),
    wall(4.3, G.zA, 4.3, 3.8, F, C1, 0.1),
    wall(4.3, 3.8, 5.63, 3.8, F, C1, 0.1),
    wall(G.x2, G.zB, 6.2, G.zB, F, C1, 0.1),
    wall(6.2, G.zB, 6.2, G.zC, F, C1, 0.1),
    wall(6.2, G.zB, 8.2, G.zB, F, C1, 0.1),
    wall(8.2, G.zB, 8.2, G.zFront, F, C1, 0.1),
    // second floor
    wall(G.x2, 5.3, 8.2, 5.3, S, LEVEL.secondFcl, 0.1),
    wall(4.15, G.zA, 4.15, 5.3, S, LEVEL.secondFcl, 0.1),
    wall(5.83, G.zA, 5.83, 5.3, S, LEVEL.secondFcl, 0.1),
    wall(7.3, G.zA, 7.3, 5.3, S, LEVEL.secondFcl, 0.1),
    wall(8.2, G.zA, 8.2, G.zFront, S, LEVEL.secondFcl, 0.1),
    wall(10.93, G.zA, 10.93, 5.4, S, LEVEL.secondFcl, 0.1),
    wall(8.2, 5.4, G.x4, 5.4, S, LEVEL.secondFcl, 0.1),
  ],
  slab: [
    // second floor slab, leaving the stair and "open to below" void over the living area
    [G.x2, C1, G.zA, G.x4, S, 6.6],
    [G.x2, C1, 6.6, 8.2, S, G.zFront],
    [9.4, C1, 6.6, G.x4, S, 6.8],
    // carport roof / balcony slab and right-side balcony
    [0.3, C1, G.zC, 6.7, S, 12.3],
    [G.x4, C1, G.zA, 15.5, S, 6.8],
  ],
  column: [
    [0.3, 0, 12.0, 0.6, C1, 12.3],
    [6.4, 0, 12.0, 6.7, C1, 12.3],
    [0.3, 0, G.zC, 0.6, C1, 9.9],
  ],
  rail: [
    [0.3, S, 12.25, 6.7, S + 1.0, 12.3],            // front balcony, glass rail
    [0.3, S, G.zC, 0.35, S + 1.0, 12.3],
    [15.45, S, G.zA, 15.5, S + 1.0, 6.8],           // side balcony
    [G.x4, S, 6.75, 15.5, S + 1.0, 6.8],
    [9.4, S, 6.78, G.x4, S + 1.0, 6.82],            // edge of the "open to below" void
    [9.38, S, 6.8, 9.42, S + 1.0, G.zFront],
  ],
  glass: [
    [8.7, 1.0, G.zFront + 0.08, 9.9, 6.0, G.zFront + 0.1],     // tall front window
    [11.7, 1.0, G.zFront + 0.08, 13.5, 6.1, G.zFront + 0.1],   // tall gridded window bay
    [3.2, S + 0.1, G.zFront + 0.08, 5.6, 6.1, G.zFront + 0.1], // master bedroom to balcony
    [3.0, 1.2, G.zC + 0.08, 5.5, 2.8, G.zC + 0.1],             // guest room
    [G.x4 + 0.08, 0.8, 3.0, G.x4 + 0.1, 3.0, 5.6],             // lanai
    [G.x4 + 0.08, S + 0.2, 3.0, G.x4 + 0.1, 6.0, 5.6],         // side balcony
  ],
  door: [[10.3, F, G.zFront + 0.08, 11.2, 3.0, G.zFront + 0.1]],
  trim: [],
  roof: [],
  soffit: [],
};

/** Stair from the living area (front) up to the second floor (rear), 16 risers. */
export const stair: Box[] = Array.from({ length: 16 }, (_, i) => {
  const rise = (S - F) / 16;
  const z1 = 10.2 - i * 0.22;
  return [8.3, F, z1 - 0.22, 9.3, F + rise * (i + 1), z1] as Box;
});

/** Hip roof: eave rectangle at top of the beam (+6500), apex +8300, 800 overhang. */
export const roof = {
  eave: { x0: 1.7, x1: 14.8, z0: 1.2, z1: 11.3, y: B },
  apexY: LEVEL.apex,
};

export const siteCentre: [number, number, number] = [8.25, 3.2, 6.6];
