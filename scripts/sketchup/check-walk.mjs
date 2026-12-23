// Check recorded walks (feet positions, one per frame) against the model's walls and the furniture boxes.
//
//   node scripts/sketchup/check-walk.mjs <walk.json> ...
//
// Each file: [{ place, dir, name, path: [[x, y, z], ...] }]. A step that crosses a wall between knee and chest
// height, outside a doorway, or ends inside a furniture box is reported. Exit code 1 if there is any.
import { readFileSync } from 'node:fs';
import { Ray, Vector3 } from 'three';
import { loadModelBVH } from './model-bvh.mjs';

const { bvh } = await loadModelBVH(undefined, (n) => /^(shell|park)/.test(n));
const { levels, boxes } = JSON.parse(readFileSync('src/viewer/rio/walk.json', 'utf8'));
const doors = JSON.parse(readFileSync('src/viewer/rio/doors.json', 'utf8'));
let bad = 0;
for (const walk of process.argv.slice(2).flatMap((f) => JSON.parse(readFileSync(f, 'utf8')))) {
  const problems = [];
  let len = 0;
  walk.path.forEach((p, i) => {
    const level = levels.findIndex((y) => Math.abs(p[1] - y) < 1);
    if (boxes.some(([l, x0, z0, x1, z1]) => l === level && p[0] > x0 && p[0] < x1 && p[2] > z0 && p[2] < z1)) problems.push(`in furniture at ${p}`);
    if (!i) return;
    const a = new Vector3(...walk.path[i - 1]), d = new Vector3(...p).sub(a); d.y = 0;
    const n = d.length(); if (n < 1e-4) return;
    len += n; d.normalize();
    for (const h of [0.5, 0.8, 1.3]) {
      const hit = bvh.raycastFirst(new Ray(new Vector3(a.x, Math.max(a.y, p[1]) + h, a.z), d), 2, 0, n);
      if (hit && !doors.some((q) => Math.hypot(hit.point.x - q.x, hit.point.z - q.z) < q.r)) problems.push(`through a wall at ${hit.point.toArray().map((v) => v.toFixed(2))}`);
    }
  });
  const end = walk.path.at(-1) ?? [];
  console.log(`${problems.length ? 'BAD  ' : 'clear'} place ${walk.place} direction ${walk.dir}: walked ${len.toFixed(1)} m, ended at ${end} (${walk.name})${len < 0.05 ? '; DID NOT MOVE' : ''}`);
  problems.slice(0, 3).forEach((q) => console.log(`        ${q}`));
  bad += problems.length;
}
process.exit(bad ? 1 : 0);
