// Furniture colliders for walking, and a check that every room can be reached and no stop starts inside something.
//
//   node --max-old-space-size=4000 scripts/sketchup/6-walk.mjs        -> src/viewer/rio/walk.json
//
// Walls, glass and floors are tested on the model itself (Walk.tsx). Furniture is reduced to boxes: the small
// things of the building (`inside` in 5-lighten.mjs) are marked on a 10 cm grid where they fill the space between
// knee and chest height, and the marked cells are joined into rectangles.
import { readFileSync, writeFileSync } from 'node:fs';
import { Ray, Vector3 } from 'three';
import { loadModelBVH } from './model-bvh.mjs';

const GLB = process.argv[2] ?? 'public/models/rio-verde-center.glb';
const C = 0.1, X0 = 8, Z0 = -33, NX = 400, NZ = 220, LEVELS = [0.42, 4.08];
const ix = (x) => Math.floor((x - X0) / C), iz = (z) => Math.floor((z - Z0) / C);
const { positions: P } = await loadModelBVH(GLB, (n) => n === 'inside');
const { bvh } = await loadModelBVH(GLB, (n) => !/^(inside|door)/.test(n));
const doors = JSON.parse(readFileSync('src/viewer/rio/doors.json', 'utf8'));
const rects = [], grids = [];
LEVELS.forEach((f, level) => {
  const grid = new Uint8Array(NX * NZ), a = new Vector3(), b = new Vector3(), c = new Vector3(), q = new Vector3();
  for (let t = 0; t < P.length; t += 9) {
    const lo = Math.min(P[t + 1], P[t + 4], P[t + 7]), hi = Math.max(P[t + 1], P[t + 4], P[t + 7]);
    if (hi < f + 0.35 || lo > f + 1.25) continue;
    a.fromArray(P, t); b.fromArray(P, t + 3); c.fromArray(P, t + 6);
    const n = Math.min(60, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.06));
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) {
      q.copy(a).multiplyScalar(1 - (i + j) / n).addScaledVector(b, i / n).addScaledVector(c, j / n);
      if (q.y < f + 0.35 || q.y > f + 1.25 || doors.some((d) => Math.hypot(q.x - d.x, q.z - d.z) < d.r + 0.25)) continue;
      const x = ix(q.x), z = iz(q.z); if (x >= 0 && z >= 0 && x < NX && z < NZ) grid[z * NX + x] = 1;
    }
  }
  // fill what is enclosed (a table top is solid, not a ring); drop specks under 0.3 m
  const out = new Uint8Array(NX * NZ), seen = new Uint8Array(NX * NZ);
  for (let s = 0; s < grid.length; s++) {
    if (!grid[s] || seen[s]) continue;
    const part = [s]; seen[s] = 1;
    for (let h = 0; h < part.length; h++) for (const d of [1, -1, NX, -NX, NX + 1, NX - 1, -NX + 1, -NX - 1]) { const k = part[h] + d; if (grid[k] && !seen[k]) { seen[k] = 1; part.push(k); } }
    const xs = part.map((k) => k % NX), zs = part.map((k) => Math.floor(k / NX));
    if (Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) < 3) continue;
    part.forEach((k) => { out[k] = 1; });
  }
  grids.push(out);
  const left = Uint8Array.from(out);
  for (let z = 0; z < NZ; z++) for (let x = 0; x < NX; x++) {
    if (!left[z * NX + x]) continue;
    let w = 1; while (x + w < NX && left[z * NX + x + w]) w++;
    let h = 1; grow: while (z + h < NZ) { for (let i = 0; i < w; i++) if (!left[(z + h) * NX + x + i]) break grow; h++; }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) left[(z + j) * NX + x + i] = 0;
    rects.push([level, +(X0 + x * C).toFixed(1), +(Z0 + z * C).toFixed(1), +(X0 + (x + w) * C).toFixed(1), +(Z0 + (z + h) * C).toFixed(1)]);
  }
});
writeFileSync('src/viewer/rio/walk.json', JSON.stringify({ note: 'Furniture as boxes for walking, from scripts/sketchup/6-walk.mjs: [level, x0, z0, x1, z1]; level 0 is the ground floor, 1 the roof deck.', levels: LEVELS, boxes: rects }));
console.log(`furniture: ${rects.length} boxes`);

/* ---------------------------------------------- which rooms can be reached */
const R = 0.28, down = new Vector3(0, -1, 0);
const inDoor = (p) => doors.some((d) => Math.hypot(p.x - d.x, p.z - d.z) < d.r);
const free = (x, z, f, level) => {
  for (const [l, x0, z0, x1, z1] of rects) if (l === level && x > x0 - R && x < x1 + R && z > z0 - R && z < z1 + R) return false;
  for (const h of [0.4, 1.3]) for (let a = 0; a < 8; a++) { const hit = bvh.raycastFirst(new Ray(new Vector3(x, f + h, z), new Vector3(Math.cos(a * Math.PI / 4), 0, Math.sin(a * Math.PI / 4))), 2, 0, R); if (hit && !inDoor(hit.point)) return false; }
  return !!bvh.raycastFirst(new Ray(new Vector3(x, f + 0.4, z), down), 2, 0, 0.9);
};
const S = 0.2, reach = new Set(), q0 = [Math.round(26.6 / S), Math.round(-21 / S)], queue = [q0]; reach.add(q0.join());
while (queue.length) { const [x, z] = queue.pop(); for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = [x + dx, z + dz], id = k.join(); if (reach.has(id) || k[0] * S < 8 || k[0] * S > 46 || k[1] * S < -33 || k[1] * S > -12) continue; if (free(k[0] * S, k[1] * S, LEVELS[0], 0)) { reach.add(id); queue.push(k); } } }
const rows = []; for (let z = -31; z <= -12.5; z += 0.4) { let r = ''; for (let x = 8; x <= 45; x += 0.2) r += reach.has([Math.round(x / S), Math.round(z / S)].join()) ? '.' : rects.some(([l, a, b, c, d]) => l === 0 && x >= a && x < c && z >= b && z < d) ? 'o' : ' '; rows.push(r); }
console.log(rows.join('\n'));
