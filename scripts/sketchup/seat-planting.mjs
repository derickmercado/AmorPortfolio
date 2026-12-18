// Ground the trees, bushes and hedges the site draws (src/viewer/rio/planting.json) on her model.
//
//   node scripts/sketchup/seat-planting.mjs work/plants/proxies.json [--from=planting.json] [--write]
//
// proxies.json: her Enscape tree and bush placeholders with names and extents, written by
// plant-proxies.py. Their pivots sit at their base (checked: within 4 cm,
// 20 cm for three tree kinds), so a placeholder's height is where she stood the plant.
//
// Why plants floated: when the park ground was added (park-ground.mjs), each plant was moved up to
// the highest of her surfaces in its 0.5 m grid cell, up to 0.6 m above it. Kerbs, planter rims and
// bench seats won, so plants beside them were lifted 0.17-0.56 m off their soil.
//
// Here each plant is grounded by a ray straight down from its top against ground and paving only:
// a hit counts when it is an upward face that is wide (surface within 3 cm at three of four points
// 0.35 m round it), so kerbs, rims, bench seats and railings are passed through. A plant moves only
// when its lowest point is above that surface (by more than 2 cm). Planting beside the visitor's
// center, the trees under its skylights and trees in her planters already sit right and are left.
// Street lights, a statue and small ornaments that the placeholder names had sent to the tree list
// ("Street" contains "tree") are dropped.
import { readFileSync, writeFileSync } from 'node:fs';
import { Ray, Vector3 } from 'three';
import { loadModelBVH } from './model-bvh.mjs';

const [proxiesPath, ...flags] = process.argv.slice(2);
const WRITE = flags.includes('--write');
const GLB = 'public/models/rio-verde-center.glb';
const PLANTING = 'src/viewer/rio/planting.json';
const DRUMS = [{ x: 16.9, z: -22.8, r: 7.8 }, { x: 28.4, z: -27.6, r: 4.8 }, { x: 35.4, z: -20.9, r: 7.9 }];
const NOT_PLANTS = /street_light|statue|^元件$/i;
const HEDGE = /^hedge/i;

const { bvh, matNames, matOf, triangles } = await loadModelBVH(GLB);
// soil and grass: a plant stands on these however narrow (her planter slabs, grass beds)
const SOIL = /grass|lawn|soil|mulch|dirt|groundcover|^ground$/i;
const soil = (h) => SOIL.test(matNames[matOf[h.face.a]]);
console.log(`model: ${(triangles / 1e6).toFixed(2)} million triangles`);

/* ------------------------------------------------- ground under a point */
const ray = new Ray(), down = new Vector3(0, -1, 0);
/** Highest upward face at (x, z) below `from` (any surface: used for the width test). */
function surfaceAt(x, z, from) {
  ray.set(new Vector3(x, from, z), down);
  const hits = bvh.raycast(ray, 2 /* DoubleSide */);
  let best = null;
  for (const h of hits) if (h.face.normal.y > 0.7 && (!best || h.point.y > best)) best = h.point.y;
  return best;
}
/** Ground or paving under (x, z), from height `top` down: the first wide upward surface. */
function groundAt(x, z, top) {
  ray.set(new Vector3(x, top, z), down);
  const hits = bvh.raycast(ray, 2).filter((h) => h.face.normal.y > 0.7).sort((a, b) => b.point.y - a.point.y);
  for (const h of hits) {
    const y = h.point.y;
    if (soil(h)) return { y, skipped: hits.indexOf(h), soil: true };
    let wide = 0;
    for (const [dx, dz] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]]) {
      const s2 = surfaceAt(x + dx, z + dz, y + 0.03);
      if (s2 !== null && Math.abs(s2 - y) <= 0.03) wide++;
    }
    if (wide >= 3) return { y, skipped: hits.indexOf(h) };
  }
  return { y: 0, skipped: hits.length };   // nothing of hers: the site's ground at street level
}

if (flags.includes('--probe')) {
  for (const spec of flags.filter((f) => /^-?\d/.test(f))) {
    const [x, z] = spec.split(',').map(Number);
    ray.set(new Vector3(x, 12, z), down);
    const hits = bvh.raycast(ray, 2).sort((a, b) => b.point.y - a.point.y);
    const side = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const r2 = new Ray(new Vector3(x, 1.0, z), new Vector3(dx, 0, dz));
      const h = bvh.raycastFirst(r2, 2); side.push(h ? h.distance.toFixed(2) : '-');
    }
    console.log(`(${x}, ${z}): hits ${hits.map((h) => `${h.point.y.toFixed(2)}${h.face.normal.y > 0.7 ? '^' : h.face.normal.y < -0.7 ? 'v' : '|'}`).join(' ')}  walls at 1.0 m: ${side.join(' ')}`);
  }
  process.exit(0);
}
/** Something solid between heights y0 (above) and y1 at (x, z): a downward face in between. */
function solidBetween(x, z, y0, y1) {
  ray.set(new Vector3(x, y0, z), down);
  return bvh.raycast(ray, 2).some((h) => h.face.normal.y < -0.7 && h.point.y < y0 - 0.01 && h.point.y > y1 + 0.01);
}
/** The plant's foliage or trunk would run into a wall at height y: rays out at knee height. */
function hitsWall(x, z, y, radius) {
  for (let a = 0; a < 8; a++) {
    const d = new Vector3(Math.cos((a * Math.PI) / 4), 0, Math.sin((a * Math.PI) / 4));
    const h = bvh.raycastFirst(new Ray(new Vector3(x, y + 0.3, z), d), 2);
    if (h && h.distance < radius && Math.abs(h.face.normal.y) < 0.5) return true;
  }
  return false;
}

/**
 * A planter that has lost its fill: a rim (wall top) within reach that stands at or above the
 * plant's own height. Returns the distance to the nearest such wall, or null.
 */
function planterRim(x, z, y, ground, reach = 2.0) {
  let near = null;
  for (let a = 0; a < 16; a++) {
    const d = new Vector3(Math.cos((a * Math.PI) / 8), 0, Math.sin((a * Math.PI) / 8));
    const h = bvh.raycastFirst(new Ray(new Vector3(x, ground + 0.3, z), d), 2);
    if (!h || h.distance > reach || Math.abs(h.face.normal.y) > 0.5) continue;
    // the wall's top, just past its face
    const top = surfaceAt(x + d.x * (h.distance + 0.08), z + d.z * (h.distance + 0.08), y + 3);
    if (top !== null && top >= y - 0.1) near = Math.min(near ?? Infinity, h.distance);
  }
  return near;
}

/** Room round a bush at height y before its foliage meets a wall (metres), up to `max`. */
function roomAt(x, z, y, max = 0.95) {
  let room = max;
  for (const h of [0.3, 0.8]) for (let a = 0; a < 16; a++) {
    const d = new Vector3(Math.cos((a * Math.PI) / 8), 0, Math.sin((a * Math.PI) / 8));
    const hit = bvh.raycastFirst(new Ray(new Vector3(x, y + h, z), d), 2);
    if (hit && Math.abs(hit.face.normal.y) < 0.5) room = Math.min(room, hit.distance);
  }
  return room;
}

/* ------------------------------------------------------------- plants */
const proxies = JSON.parse(readFileSync(proxiesPath, 'utf8'));
const FROM = flags.find((f) => f.startsWith('--from='))?.slice(7) ?? PLANTING;   // the planting as it came from park-ground.mjs
const planting = JSON.parse(readFileSync(FROM, 'utf8'));
const nearBuilding = (x, z) => DRUMS.some((d) => Math.hypot(x - d.x, z - d.z) < d.r + 3.5);
const out = { trees: [], bushes: [], hedges: [], beds: [] };
const moves = [], dropped = [], held = [], beds = [], kept = { building: 0, right: 0 };
const counts = {};
for (const [key, list] of [['trees', planting.trees], ['bushes', planting.bushes]]) {
  for (const [x, y, z] of list) {
    const p = proxies.find((r) => Math.abs(r.origin[0] - x) < 0.02 && Math.abs(r.origin[2] - z) < 0.02);
    const name = p ? p.name.replace(/_\d+$/, '') : '?';
    if (NOT_PLANTS.test(name)) { dropped.push(`${name} at ${x.toFixed(1)}, ${z.toFixed(1)}`); continue; }
    const hedge = HEDGE.test(name);
    const dest = hedge ? 'hedges' : key;
    if (nearBuilding(x, z)) { kept.building++; out[dest].push(hedge ? hedgeOf(p, y) : [x, y, z]); continue; }
    // the drawn plant's lowest point: trunk foot or the bottom of the foliage, both at y
    const g = groundAt(x, z, Math.max(y, p ? p.max[1] : y) + 0.2);
    let ny = y;
    const radius = key === 'trees' ? 0.3 : hedge ? 0.25 : 0.45;   // trunk, hedge half-depth, bush foliage
    // set in a planter whose fill is missing: keep the plant where she put it and fill the planter under it
    const rim = y - g.y > 0.3 ? planterRim(x, z, y, g.y) : null;
    if (rim !== null) {
      beds.push({ name, x, z, y, ground: g.y });
      out.beds.push([x, y, z, +Math.min(1.1, rim - 0.05).toFixed(2)]);   // fill disc: centre, top, radius (kept inside the rim)
      out[dest].push(hedge ? hedgeOf(p, y) : [x, y, z]);
      continue;
    }
    const blocked = y - g.y > 0.02 && (solidBetween(x, z, y, g.y) || hitsWall(x, z, g.y, radius));
    if (blocked) { held.push({ name, x, z, y, ground: g.y }); out[dest].push(hedge ? hedgeOf(p, y) : [x, y, z]); continue; }
    if (y - g.y > 0.02 && !(g.soil && Math.abs(y - g.y) <= 0.02)) {
      ny = +g.y.toFixed(3);
      moves.push({ name, x, z, from: y, to: ny, gap: y - g.y, passed: g.skipped });
      counts[name] = (counts[name] ?? 0) + 1;
    } else kept.right++;
    out[dest].push(hedge ? hedgeOf(p, ny) : [x, ny, z]);
  }
}
/** A hedge module as its footprint: centre x, ground y, centre z, length, depth, height, angle. */
function hedgeOf(p, y) {
  const len = Math.max(p.max[0] - p.min[0], p.max[2] - p.min[2]), dep = Math.min(p.max[0] - p.min[0], p.max[2] - p.min[2]);
  const alongX = p.max[0] - p.min[0] >= p.max[2] - p.min[2];
  return [+((p.min[0] + p.max[0]) / 2).toFixed(3), y, +((p.min[2] + p.max[2]) / 2).toFixed(3), +len.toFixed(2), +dep.toFixed(2), +(p.max[1] - p.min[1]).toFixed(2), alongX ? 0 : 90];
}

console.log(`kept as they were: ${kept.right} already on the ground, ${kept.building} beside the visitor's center`);
console.log(`grounded: ${moves.length} (lowest point was ${Math.min(...moves.map((m) => m.gap)).toFixed(2)}-${Math.max(...moves.map((m) => m.gap)).toFixed(2)} m above the surface)`);
console.log('  by kind:', Object.entries(counts).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n}`).join(', '));
console.log(`  passed through on the way down (kerbs, rims, seats): ${moves.filter((m) => m.passed > 0).length} plants`);
console.log(`dropped (not plants): ${dropped.length}: ${[...new Set(dropped.map((d) => d.split(' at ')[0]))].join(', ')}`);
console.log(`hedges: ${out.hedges.length}`);
console.log(`in planters missing their fill (kept, fill added under them): ${beds.length}`);
beds.forEach((h) => console.log(`  ${h.name} at ${h.x.toFixed(1)}, ${h.z.toFixed(1)}: ${h.y.toFixed(2)} m (planter floor ${h.ground.toFixed(2)} m)`));
console.log(`held where they are (ground below is behind a wall or under something solid): ${held.length}`);
held.forEach((h) => console.log(`  ${h.name} at ${h.x.toFixed(1)}, ${h.z.toFixed(1)}: ${h.y.toFixed(2)} m, ground found at ${h.ground.toFixed(2)} m`));
let capped = 0;
out.bushes = out.bushes.map(([x, y, z]) => {
  const room = roomAt(x, z, y);
  if (room >= 0.95) return [x, y, z];
  capped++;
  return [x, y, z, +Math.max(0.25, room - 0.05).toFixed(2)];
});
console.log(`bushes beside walls, kept to the room they have: ${capped}`);
if (WRITE) {
  writeFileSync(PLANTING, JSON.stringify({ note: planting.note, ...out }));
  console.log(`wrote ${PLANTING}`);
}
writeFileSync('work/plants/moves.json', JSON.stringify(moves, null, 1));
