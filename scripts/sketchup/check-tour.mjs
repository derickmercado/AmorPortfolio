// Check the guided tour's camera moves (src/viewer/rio/tour.json) against the model and the trees.
//
//   node scripts/sketchup/check-tour.mjs
//
// Every move between neighbouring stops, both ways, is sampled along the same curve the viewer
// flies (src/viewer/tourPath.ts). Between samples five rays are cast (the centre and four offsets
// of 0.25 m, the camera's near distance plus a margin) against the model; a hit inside one of the
// doorways counts as passing through the door. Trees and bushes drawn by the site are tested as
// trunks, crowns and bushes of generous size. Any hit is reported with its place; exit code 1.
import { readFileSync } from 'node:fs';
import { Ray, Vector3 } from 'three';
import { loadModelBVH } from './model-bvh.mjs';
import { routeCurve, routePoints } from '../../src/viewer/tourPath.ts';
import { DRUMS, SIGHT_LINES } from '../../src/viewer/rio/glbLayout.ts';

const tour = JSON.parse(readFileSync('src/viewer/rio/tour.json', 'utf8'));
const doors = JSON.parse(readFileSync('src/viewer/rio/doors.json', 'utf8'));
const planting = JSON.parse(readFileSync('src/viewer/rio/planting.json', 'utf8'));
const { bvh } = await loadModelBVH();

// the trees the site draws (RioSite.tsx: none near the building except under its skylights, none in sight lines)
const toSegment = (x, z, a, b) => {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (a[0] + t * dx), z - (a[2] + t * dz));
};
const near = (x, z, pad) => Object.values(DRUMS).some((d) => Math.hypot(x - d.x, z - d.z) < d.r + pad);
const skylight = (x, z) => [DRUMS.admin, DRUMS.exhibit].some((d) => Math.hypot(x - d.x, z - d.z) < 2.6);
const trees = planting.trees.filter(([x, , z]) => (!near(x, z, 3.5) || skylight(x, z)) && !SIGHT_LINES.some((l) => toSegment(x, z, l.from, l.to) < l.width / 2));
/** Distance from p to the nearest tree trunk, crown or bush (negative inside). */
function plantClearance(p) {
  let d = Infinity;
  for (const [x, y, z] of trees) {
    const h = Math.hypot(p.x - x, p.z - z);
    if (p.y >= y && p.y <= y + 6.5) d = Math.min(d, h - 0.35);                     // trunk (generous: 6.5 m)
    d = Math.min(d, Math.hypot(h, p.y - (y + 5.6)) - 3.3);                          // crown
  }
  for (const [x, y, z, room] of planting.bushes) d = Math.min(d, Math.hypot(p.x - x, p.z - z, (p.y - (y + 0.5)) * 1.3) - Math.min(0.95, room ?? 0.95));
  return d;
}

const inDoor = (p) => doors.some(({ x, z, r }) => Math.hypot(p.x - x, p.z - z) < r);
const OFFSETS = [[0, 0], [0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]];
const up = new Vector3(0, 1, 0);

function checkMove(from, to) {
  const curve = routeCurve(routePoints(tour, from, to));
  const n = Math.ceil(curve.getLength() / 0.25);
  const pts = curve.getSpacedPoints(n);
  const problems = [];
  let minPlant = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dir = b.clone().sub(a); const len = dir.length(); dir.normalize();
    const side = new Vector3().crossVectors(dir, up); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    const vert = new Vector3().crossVectors(side, dir).normalize();
    for (const [u, v] of OFFSETS) {
      const o = a.clone().addScaledVector(side, u).addScaledVector(vert, v);
      const hit = bvh.raycastFirst(new Ray(o, dir), 2, 0, len);
      if (hit && !inDoor(hit.point)) { problems.push(`wall at ${hit.point.toArray().map((c) => c.toFixed(1)).join(', ')}`); break; }
    }
    const c = plantClearance(a); minPlant = Math.min(minPlant, c);
    if (c < 0) problems.push(`tree or bush at ${a.toArray().map((q) => q.toFixed(1)).join(', ')}`);
  }
  return { length: curve.getLength(), problems: [...new Set(problems)], minPlant };
}

let bad = 0, jumps = 0;
// every pair: neighbours (Next / Back, arrow keys, swipes) and jumps with the progress dots
const pairs = [];
for (let f = 0; f < tour.stops.length; f++) for (let t = 0; t < tour.stops.length; t++) if (f !== t) pairs.push([f, t]);
for (const [f, t] of pairs) {
  {
    const r = checkMove(f, t);
    const tag = `${tour.stops[f].label} → ${tour.stops[t].label}`;
    if (Math.abs(f - t) > 1 && !r.problems.length) { jumps++; continue; }
    console.log(`${r.problems.length ? 'BLOCKED' : 'clear  '}  ${tag}  (${r.length.toFixed(0)} m, nearest planting ${r.minPlant.toFixed(2)} m)`);
    r.problems.slice(0, 6).forEach((p) => console.log(`           ${p}`));
    if (r.problems.length) bad++;
  }
}
console.log(`jumps between stops that are not neighbours: ${jumps} clear, ${pairs.filter(([f, t]) => Math.abs(f - t) > 1).length - jumps} blocked`);
process.exit(bad ? 1 : 0);
