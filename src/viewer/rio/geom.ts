import { BufferGeometry, Float32BufferAttribute, Path, Shape, ShapeGeometry, ExtrudeGeometry } from 'three';

/**
 * Geometry for curved walls traced from her floor plans. Angles are measured in plan
 * as atan2(z, x): 0 points to +x (east), +π/2 to +z (south, toward F. Concepcion).
 */

export interface Circle { x: number; z: number; r: number }
type Height = number | ((a: number) => number);
const at = (h: Height, a: number) => (typeof h === 'number' ? h : h(a));

/**
 * A solid curved wall: an annular sector of thickness `t` centred on radius `r`,
 * from angle a0 to a1, between heights y0 and y1 (either may vary with the angle).
 * Faces wind outward so the massing material's back-face poché never shows.
 * Material groups: 0 outer face, 1 inner face, 2 top, bottom and ends.
 * UVs are in metres (u along the wall, v up), so textures tile at a fixed size.
 */
export function arcSolid(r: number, t: number, a0: number, a1: number, y0: Height, y1: Height, step = 0.2) {
  const ro = r + t / 2, ri = Math.max(0.001, r - t / 2);
  const n = Math.max(2, Math.ceil((Math.abs(a1 - a0) * ro) / step));
  const full = Math.abs(a1 - a0) >= Math.PI * 2 - 1e-4;
  const pos: number[] = [], uv: number[] = [], nor: number[] = [];
  const groups: Array<[number, number, number]> = [];
  const P = (rad: number, a: number, y: number) => [Math.cos(a) * rad, y, Math.sin(a) * rad];
  const tri = (pts: number[][], uvs: number[][], ns: number[][]) => {
    pts.forEach((p, i) => { pos.push(...p); uv.push(...uvs[i]); nor.push(...ns[i]); });
  };
  const quad = (p: number[][], u: number[][], nr: number[][], flip: boolean) => {
    const o = flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
    tri(o.map((k) => p[k]), o.map((k) => u[k]), o.map((k) => nr[k]));
  };
  const start = () => pos.length / 3;
  const close = (s: number, g: number) => groups.push([s, pos.length / 3 - s, g]);
  const angles = Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n);
  const dir = a1 >= a0 ? 1 : -1;

  for (const [rad, g, outward] of [[ro, 0, true], [ri, 1, false]] as const) {
    const s = start();
    for (let i = 0; i < n; i++) {
      const a = angles[i], b = angles[i + 1];
      const p = [P(rad, a, at(y0, a)), P(rad, b, at(y0, b)), P(rad, b, at(y1, b)), P(rad, a, at(y1, a))];
      const u = [[a * rad, at(y0, a)], [b * rad, at(y0, b)], [b * rad, at(y1, b)], [a * rad, at(y1, a)]];
      const k = outward ? 1 : -1;
      const nr = [a, b, b, a].map((x) => [Math.cos(x) * k, 0, Math.sin(x) * k]);
      // (p0,p1,p2) faces inward when angles increase; flip for the outer face
      quad(p, u, nr, outward === (dir > 0));
    }
    close(s, g);
  }
  const s = start();
  for (let i = 0; i < n; i++) {
    const a = angles[i], b = angles[i + 1];
    for (const [h, up] of [[y1, true], [y0, false]] as const) {
      const p = [P(ri, a, at(h, a)), P(ro, a, at(h, a)), P(ro, b, at(h, b)), P(ri, b, at(h, b))];
      const u = p.map((q) => [q[0], q[2]]);
      const nr = p.map(() => [0, up ? 1 : -1, 0]);
      quad(p, u, nr, up === (dir > 0));
    }
  }
  if (!full) {
    for (const [a, end] of [[a0, false], [a1, true]] as const) {
      const p = [P(ri, a, at(y0, a)), P(ro, a, at(y0, a)), P(ro, a, at(y1, a)), P(ri, a, at(y1, a))];
      const u = [[0, p[0][1]], [t, p[1][1]], [t, p[2][1]], [0, p[3][1]]];
      const tn = [-Math.sin(a) * dir * (end ? 1 : -1), 0, Math.cos(a) * dir * (end ? 1 : -1)];
      quad(p, u, p.map(() => tn), end !== (dir > 0));
    }
  }
  close(s, 2);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  groups.forEach(([st, c, m]) => geo.addGroup(st, c, m));
  return geo;
}

/** Angles where circle i meets the others. */
function cuts(cs: Circle[], i: number) {
  const a = cs[i], out: number[] = [];
  cs.forEach((b, j) => {
    if (j === i) return;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d >= a.r + b.r || d <= Math.abs(a.r - b.r)) return;
    const base = Math.atan2(b.z - a.z, b.x - a.x);
    const half = Math.acos((d * d + a.r * a.r - b.r * b.r) / (2 * d * a.r));
    out.push(base - half, base + half);
  });
  return out;
}

const norm = (a: number) => ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);

/** Arcs of circle i that lie on the outside of the union of all circles, as [a0, a1] with a1 > a0. */
export function exposedRuns(cs: Circle[], i: number): Array<[number, number]> {
  const c = cs[i];
  const marks = cuts(cs, i).map(norm).sort((p, q) => p - q);
  if (!marks.length) return [[0, Math.PI * 2]];
  const runs: Array<[number, number]> = [];
  for (let k = 0; k < marks.length; k++) {
    const a0 = marks[k], a1 = k + 1 < marks.length ? marks[k + 1] : marks[0] + Math.PI * 2;
    const m = (a0 + a1) / 2, px = c.x + Math.cos(m) * c.r, pz = c.z + Math.sin(m) * c.r;
    const inside = cs.some((o, j) => j !== i && Math.hypot(px - o.x, pz - o.z) < o.r);
    if (!inside) runs.push([a0, a1]);
  }
  // join a run that wraps past 2π with the one starting at 0
  if (runs.length > 1) {
    const first = runs[0], last = runs[runs.length - 1];
    if (Math.abs(last[1] - (first[0] + Math.PI * 2)) < 1e-6) { runs.pop(); runs[0] = [last[0], first[1] + Math.PI * 2]; }
  }
  return runs;
}

/** Outline of the union of the circles (star-shaped around `pivot`), as a closed point list. */
export function unionOutline(cs: Circle[], pivot: { x: number; z: number }, step = 0.15) {
  const pts: Array<[number, number]> = [];
  cs.forEach((c, i) => exposedRuns(cs, i).forEach(([a0, a1]) => {
    const n = Math.max(2, Math.ceil(((a1 - a0) * c.r) / step));
    for (let k = 0; k <= n; k++) {
      const a = a0 + ((a1 - a0) * k) / n;
      pts.push([c.x + Math.cos(a) * c.r, c.z + Math.sin(a) * c.r]);
    }
  }));
  pts.sort((p, q) => Math.atan2(p[1] - pivot.z, p[0] - pivot.x) - Math.atan2(q[1] - pivot.z, q[0] - pivot.x));
  return pts;
}

/**
 * Slab (extruded up from y = 0 by `depth`) or flat surface (depth 0) over the union
 * outline, with round holes. Shape y is world -z, so the slab lies the right way up.
 */
export function outlineGeometry(outline: Array<[number, number]>, holes: Circle[], depth: number) {
  const sh = new Shape(outline.map(([x, z]) => ({ x, y: -z }) as never));
  holes.forEach((h) => { const p = new Path(); p.absarc(h.x, -h.z, h.r, 0, Math.PI * 2, true); sh.holes.push(p); });
  const g = depth > 0 ? new ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 48 }) : new ShapeGeometry(sh, 48);
  g.rotateX(-Math.PI / 2);
  return g;
}
