// Is anything in the model hanging in the air?
//
//   node --max-old-space-size=3000 scripts/sketchup/check-floating.mjs [model.glb]
//
// Fills a 10 cm grid with every face of the model, then spreads from the ground (the streets, 0 m) through
// neighbouring filled cells. Whatever is not reached touches nothing that stands on the ground: gaps over
// 10-20 cm are found, smaller ones are not. Prints what hangs, largest first; exit code 1 if there is any.
import { loadModelBVH } from './model-bvh.mjs';

const C = 0.1, X0 = -30, Y0 = -0.5, Z0 = -42, NX = 3650, NY = 130, NZ = 700, GROUND = 0.2;
const { positions: P, matOf, matNames } = await loadModelBVH(process.argv[2]);
const grid = new Uint8Array(NX * NY * NZ), at = (x, y, z) => (z * NY + y) * NX + x;
const matAt = new Map();
let outside = 0;
for (let i = 0; i < P.length; i += 9) {
  const ax = P[i], ay = P[i + 1], az = P[i + 2], ux = P[i + 3] - ax, uy = P[i + 4] - ay, uz = P[i + 5] - az, vx = P[i + 6] - ax, vy = P[i + 7] - ay, vz = P[i + 8] - az;
  const long = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2));
  if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-10) continue;   // faces without any area are never seen
  const n = Math.max(1, Math.ceil(long / (C * 0.7)));
  for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) {
    const x = Math.floor((ax + (ux * a + vx * b) / n - X0) / C), y = Math.floor((ay + (uy * a + vy * b) / n - Y0) / C), z = Math.floor((az + (uz * a + vz * b) / n - Z0) / C);
    if (x < 1 || y < 1 || z < 1 || x >= NX - 1 || y >= NY - 1 || z >= NZ - 1) { outside++; continue; }
    const k = at(x, y, z); if (!grid[k]) { grid[k] = 1; if (a === 0 && b === 0) matAt.set(k, matOf[i / 3]); }
  }
}
const near = []; for (let z = -1; z < 2; z++) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) if (x || y || z) near.push(at(x, y, z));
const spread = (start) => { const st = start, got = []; while (st.length) { const k = st.pop(); got.push(k); for (const d of near) if (grid[k + d] === 1) { grid[k + d] = 2; st.push(k + d); } } return got; };
const feet = []; let all = 0;
for (let k = 0; k < grid.length; k++) if (grid[k]) { all++; if (Math.floor(k / NX) % NY <= Math.floor((GROUND - Y0) / C)) { grid[k] = 2; feet.push(k); } }
spread(feet);
const hang = [];
for (let k = 0; k < grid.length; k++) if (grid[k] === 1) {
  grid[k] = 2; const got = spread([k]), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], m = new Set();
  for (const g of got) { [X0 + (g % NX) * C, Y0 + (Math.floor(g / NX) % NY) * C, Z0 + Math.floor(g / NX / NY) * C].forEach((v, j) => { lo[j] = Math.min(lo[j], v); hi[j] = Math.max(hi[j], v + C); }); if (matAt.has(g)) m.add(matNames[matAt.get(g)]); }
  hang.push({ n: got.length, lo, hi, m });
}
const f = (v) => v.map((q) => q.toFixed(1)).join(', '), bad = hang.sort((a, b) => b.n - a.n);
for (const h of bad) console.log(`${String(h.n).padStart(6)} cells  ${f(h.lo)}  to  ${f(h.hi)}   ${[...h.m].slice(0, 4).join(' | ')}`);
console.log(`${all} filled cells (${outside} samples outside the grid); ${bad.length} parts hang in the air`);
process.exitCode = bad.length ? 1 : 0;
