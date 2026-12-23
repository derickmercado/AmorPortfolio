import { seeded } from '../shared';
import { ROADS } from './glbLayout';

/** Pale blocks standing for the neighbouring buildings: [x, z, width, depth, height, shade]. */
export const NEIGHBOURS = (() => {
  const r = seeded(5), out: Array<[number, number, number, number, number, number]> = [];
  const row = (x0: number, x1: number, z0: number, z1: number) => {
    for (let x = x0; x < x1;) {
      const w = 12 + r() * 20, d = 10 + r() * (z1 - z0 - 10), h = 5 + r() * 11;
      out.push([x + w / 2, z0 + d / 2 + r() * Math.max(0, z1 - z0 - d), w, d, h, r()]);
      x += w + 3 + r() * 6;
    }
  };
  row(58, 330, -46, -24);                      // north of F. Concepcion, set back from the curved stair, leaving the gap of p.9
  row(-6, 330, ROADS.alcalde.z1 + 5, 62);      // south of Alcalde Jose
  for (let z = -60; z < 60;) {                 // west of A. Mabini
    const d = 12 + r() * 16, w = 12 + r() * 14, h = 6 + r() * 12;
    out.push([ROADS.mabini.x0 - 4 - w / 2, z + d / 2, w, d, h, r()]); z += d + 4 + r() * 5;
  }
  return out;
})();
