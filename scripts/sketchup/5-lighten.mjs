// Make the optimised model light enough to run smoothly, and repair small defects in it.
//
//   node --max-old-space-size=5000 scripts/sketchup/5-lighten.mjs <in.glb> <out.glb>
//
// 4-optimize.mjs kept 792 instanced batches, 1,188 draw calls and 4.3 million triangles, which ran at
// 6 frames a second on a laptop GPU. This pass:
// 1. repairs: reception pendant, stretched green-wall texture, planter gaps, the open roof wedge;
// 2. drops faces stored twice in the same place (one per side): every material is double-sided;
// 3. simplifies each mesh on its own, by a tolerance in millimetres that depends on where it stands;
// 4. cuts the five office doors of her plan, which the model's walls run through;
// 5. merges everything into a few regions, one draw call per material: plain colours share one
//    vertex-coloured material, small pictures share one atlas.
// Regions are named for the viewer: `door-N` (leaves that open when you come near), `shell` (the building), `inside` (small things in it, hidden from
// afar) and `park-N` (60 m stretches of park, culled when out of view).
import { statSync } from 'node:fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { dedup, draco, prune, textureCompress } from '@gltf-transform/functions';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';

const [input, output] = process.argv.slice(2);
const t0 = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t0) / 1000).toFixed(0).padStart(3)} s]`, ...a);
await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule(),
});
const src = await io.read(input);

/* ---------------------------------------------------------------- read */
const LOBBY = { x: 28.4, z: -27.6 }, COURT = { x: 16.95, z: -22.8 };
const inBuilding = (x, z) => x > 7 && x < 48 && z > -33 && z < -10;
/** Every primitive once, with the world matrix of each place it stands. */
const prims = [];
for (const node of src.getRoot().listNodes()) {
  const mesh = node.getMesh();
  if (!mesh) continue;
  const W = new Matrix4().fromArray(node.getWorldMatrix()), e = node.getExtension('EXT_mesh_gpu_instancing');
  const mats = [];
  if (e) {
    const [T, R, S] = ['TRANSLATION', 'ROTATION', 'SCALE'].map((k) => e.getAttribute(k));
    for (let i = 0; i < (T ?? R ?? S).getCount(); i++) {
      mats.push(W.clone().multiply(new Matrix4().compose(
        new Vector3().fromArray(T ? T.getElement(i, []) : [0, 0, 0]),
        new Quaternion().fromArray(R ? R.getElement(i, []) : [0, 0, 0, 1]).normalize(),
        new Vector3().fromArray(S ? S.getElement(i, []) : [1, 1, 1]))));
    }
  } else mats.push(W);
  for (const p of mesh.listPrimitives()) {
    const read = (k, n) => { const a = p.getAttribute(k); if (!a) return null; const o = new Float32Array(a.getCount() * n), v = []; for (let i = 0; i < a.getCount(); i++) { a.getElement(i, v); for (let j = 0; j < n; j++) o[i * n + j] = v[j]; } return o; };
    const pos = read('POSITION', 3);
    const idx = p.getIndices() ? Uint32Array.from(p.getIndices().getArray()) : Uint32Array.from({ length: pos.length / 3 }, (_, i) => i);
    prims.push({ name: node.getName(), mat: p.getMaterial(), pos, nor: read('NORMAL', 3), uv: read('TEXCOORD_0', 2), idx, mats });
  }
}
const drawn = () => prims.reduce((n, p) => n + (p.idx.length / 3) * p.mats.length, 0);
const box = (p, M) => {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], v = new Vector3();
  for (let i = 0; i < p.pos.length; i += 3) { v.set(p.pos[i], p.pos[i + 1], p.pos[i + 2]).applyMatrix4(M); [v.x, v.y, v.z].forEach((c, k) => { lo[k] = Math.min(lo[k], c); hi[k] = Math.max(hi[k], c); }); }
  return { lo, hi, c: lo.map((l, k) => (l + hi[k]) / 2), s: hi.map((h, k) => h - lo[k]) };
};
log('read', prims.length, 'primitives,', Math.round(drawn()), 'triangles drawn');

/* -------------------------------------------------------------- repair */
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const extra = new Document();
const plain = (name, color, rough = 0.85) => extra.createMaterial(name).setBaseColorFactor([...hex(color), 1]).setRoughnessFactor(rough).setMetallicFactor(0);
const add = (name, mat, tris, normalOf) => prims.push({
  name, mat, uv: null, mats: [new Matrix4()], fixed: true,
  pos: Float32Array.from(tris.flat()), nor: Float32Array.from(tris.flatMap((v) => normalOf(v))), idx: Uint32Array.from({ length: tris.length }, (_, i) => i),
});

/** Thin upright rods: [x, z, from, to] each. */
const addRods = (name, mat, rods, r) => {
  const tris = [], nors = [];
  for (const [x, z, y0, y1] of rods) for (let i = 0; i < 6; i++) {
    const [a, b] = [i, i + 1].map((k) => [Math.cos((k / 6) * Math.PI * 2), Math.sin((k / 6) * Math.PI * 2)]), P = (q, y) => [x + q[0] * r, y, z + q[1] * r], N = (q) => [q[0], 0, q[1]];
    tris.push(P(a, y0), P(a, y1), P(b, y1), P(a, y0), P(b, y1), P(b, y0)); nors.push(N(a), N(a), N(b), N(a), N(b), N(b));
  }
  let k = 0; add(name, mat, tris, () => nors[k++]);
};

// Pendant over the reception desk: a 72-face ball open at the bottom. A smooth closed globe instead.
{
  const near = [28.47, 3.25, -26.78], ball = [];
  for (const p of prims) {
    if (p.mats.length > 1) continue;
    const M = p.mats[0], v = new Vector3(), at = (i) => v.fromArray(p.pos, i * 3).applyMatrix4(M).toArray(), left = [];
    if (Math.abs(box(p, M).c[0] - near[0]) > 200) continue;
    for (let t = 0; t < p.idx.length; t += 3) {
      const tri = [0, 1, 2].map((k) => at(p.idx[t + k]));
      if (tri.every((q) => Math.hypot(q[0] - near[0], q[2] - near[2]) < 0.75 && q[1] > 2.5 && q[1] < 3.95) && tri.some((q) => Math.hypot(q[0] - near[0], q[2] - near[2]) > 0.12)) ball.push(...tri);
      else left.push(p.idx[t], p.idx[t + 1], p.idx[t + 2]);
    }
    if (left.length !== p.idx.length) { log('pendant part taken out of', p.mat.getName(), (p.idx.length - left.length) / 3, 'faces'); p.idx = Uint32Array.from(left); }
  }
  const lo = [0, 1, 2].map((k) => Math.min(...ball.map((q) => q[k]))), hi = [0, 1, 2].map((k) => Math.max(...ball.map((q) => q[k])));
  const c = lo.map((l, k) => (l + hi[k]) / 2), r = Math.max(hi[0] - lo[0], hi[2] - lo[2]) / 2, cy = lo[1] + r, tris = [];
  const at = (i, j) => { const a = (i / 40) * Math.PI * 2, f = (j / 24) * Math.PI; return [c[0] + r * Math.sin(f) * Math.cos(a), cy + r * Math.cos(f), c[2] + r * Math.sin(f) * Math.sin(a)]; };
  for (let i = 0; i < 40; i++) for (let j = 0; j < 24; j++) { const [A, B, C, D] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; if (j) tris.push(A, B, C); if (j < 23) tris.push(A, C, D); }
  add('Pendant globe', plain('Pendant globe', '#f7f3ea', 0.35).setEmissiveFactor([0.22, 0.2, 0.16]), tris, (v) => [(v[0] - c[0]) / r, (v[1] - cy) / r, (v[2] - c[2]) / r]);
  addRods('Pendant cord', plain('Pendant cord', '#8d9094', 0.6), [[28.334, -26.803, 3.6, 4.09]], 0.006);   // hers is thinner than a hair and cannot be seen
  log('pendant: smooth closed globe at', c.map((v) => v.toFixed(2)).join(', '), 'radius', r.toFixed(2), 'height was', (hi[1] - lo[1]).toFixed(2));
}

// Green walls at reception: strips of the grass texture were stretched sideways. Wrap it evenly round the lobby.
let greens = 0;
for (const p of prims) {
  if (!/Grass_Dark_Green|Leaves_Green/.test(p.mat.getName()) || !p.uv || p.mats.length > 1) continue;
  const M = p.mats[0], w = (i) => new Vector3().fromArray(p.pos, i * 3).applyMatrix4(M), pos = [...p.pos], nor = [...p.nor], uv = [...p.uv];
  for (let t = 0; t < p.idx.length; t += 3) {
    const id = [0, 1, 2].map((k) => p.idx[t + k]), [a, b, c] = id.map(w), n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (Math.abs(n.y) > 0.3 || !inBuilding(a.x, a.z)) continue;
    greens++;
    id.forEach((i, k) => {   // each face gets its own corners: strips shared corners that were mapped sideways
      const q = [a, b, c][k], u = pos.length / 3;
      pos.push(...p.pos.slice(i * 3, i * 3 + 3)); nor.push(...p.nor.slice(i * 3, i * 3 + 3));
      const out = Math.hypot(q.x - LOBBY.x, q.z - LOBBY.z), edge = Math.abs(n.x * (q.x - LOBBY.x) + n.z * (q.z - LOBBY.z)) / out < 0.5;   // the panel's narrow side faces
      uv.push((edge ? out : Math.atan2(q.x - LOBBY.x, LOBBY.z - q.z) * 4.4) / 1.2, q.y / 1.2);   // measured from the back wall, so the seam falls at the open side
      p.idx[t + k] = u;
    });
  }
  p.pos = Float32Array.from(pos); p.nor = Float32Array.from(nor); p.uv = Float32Array.from(uv);
}
log('green wall: evenly mapped', greens, 'faces');

// Courtyard planter: the stones are laid with gaps and nothing behind them. A dark core behind the stones.
{
  const tris = [], r = 0.99, y0 = 0.2, y1 = 0.8;
  for (let i = 0; i < 48; i++) {
    const [a, b] = [i, i + 1].map((k) => (k / 48) * Math.PI * 2), P = (q, y) => [COURT.x + Math.cos(q) * r, y, COURT.z + Math.sin(q) * r];
    tris.push(P(a, y0), P(a, y1), P(b, y1), P(a, y0), P(b, y1), P(b, y0));
  }
  add('Planter core', plain('Planter core', '#55504a', 0.95), tris, (v) => [(v[0] - COURT.x) / r, 0, (v[2] - COURT.z) / r]);
}

// Office doors: her plan (p.11) draws a door into each room of the administrative wing, but the model's walls run
// through. Cut the five openings where the plan has them (the model is turned 12 degrees from the drawing).
// Each door: name, where it is, which way its wall faces (angle), half width; walls are cut 0.6 m either side of it.
const ring = (name, deg, r) => { const a = (deg * Math.PI) / 180; return { name, x: COURT.x + Math.cos(a) * r, z: COURT.z + Math.sin(a) * r, a, half: 0.48 }; };
const DOORS = [ring('Administrative Office', 295, 3.75), ring('Staff Room', 203, 3.75), ring('Security Office', 156, 3.8), ring('Conference Room', 119, 3.9),
  ring('Restroom', 58, 5.17)];   // her plan has it in the side wall, but the model leaves only 0.7 m there
const FLOOR_Y = 0.42, DOOR_H = 2.15;
{
  let cut = 0;
  for (const d of DOORS) {
    const n = [Math.cos(d.a), Math.sin(d.a)], t = [-n[1], n[0]];   // through the wall, along the wall
    const side = (q) => { const x = q[0] - d.x, z = q[2] - d.z; return [x * n[0] + z * n[1], x * t[0] + z * t[1], q[1]]; };
    const planes = [(q) => side(q)[1] - d.half, (q) => -side(q)[1] - d.half, (q) => q[1] - (FLOOR_Y + DOOR_H), (q) => FLOOR_Y + 0.02 - q[1]];
    for (const p of prims) {
      if (p.mats.length > 1 || p.fixed || !/^material$/.test(p.mat.getName())) continue;
      const M = p.mats[0], inv = M.clone().invert(), v = new Vector3(), w = (i) => v.fromArray(p.pos, i * 3).applyMatrix4(M).toArray(), keep = [], pos = [], nor = [], base = p.pos.length / 3;
      for (let f = 0; f < p.idx.length; f += 3) {
        const id = [p.idx[f], p.idx[f + 1], p.idx[f + 2]], tri = id.map(w), s3 = tri.map(side);
        const lo = [0, 1, 2].map((k) => Math.min(...s3.map((q) => q[k]))), hi = [0, 1, 2].map((k) => Math.max(...s3.map((q) => q[k])));
        if (lo[0] > 0.6 || hi[0] < -0.6 || lo[1] > d.half || hi[1] < -d.half || lo[2] > FLOOR_Y + DOOR_H || hi[2] < FLOOR_Y + 0.05) { keep.push(...id); continue; }
        // take the opening out of the face: keep what lies outside each side of it in turn
        let rest = tri; cut++;
        for (const g of planes) {
          const outside = [], inside = [];
          for (let k = 0; k < rest.length; k++) {
            const A = rest[k], B = rest[(k + 1) % rest.length], ga = g(A), gb = g(B);
            (ga >= 0 ? outside : inside).push(A);
            if (ga * gb < 0) { const u = ga / (ga - gb), X = A.map((c, j) => c + (B[j] - c) * u); outside.push(X); inside.push(X); }
          }
          for (let k = 1; k + 1 < outside.length; k++) for (const q of [outside[0], outside[k], outside[k + 1]]) { keep.push(base + pos.length / 3); pos.push(...new Vector3(...q).applyMatrix4(inv).toArray()); nor.push(...p.nor.slice(id[0] * 3, id[0] * 3 + 3)); }
          rest = inside; if (rest.length < 3) break;
        }
      }
      if (pos.length) { p.pos = Float32Array.from([...p.pos, ...pos]); p.nor = Float32Array.from([...p.nor, ...nor]); if (p.uv) p.uv = Float32Array.from([...p.uv, ...new Array((pos.length / 3) * 2).fill(0)]); }
      p.idx = Uint32Array.from(keep);
    }
    // lining of the opening and a plain timber leaf
    const P = (u, k, y) => [d.x + n[0] * u + t[0] * k, y, d.z + n[1] * u + t[1] * k], quad = (a, b, c, e) => [a, b, c, a, c, e];
    const h0 = FLOOR_Y, h1 = FLOOR_Y + DOOR_H, w = d.half, g = 0.17;
    const lining = plain('Door lining', '#3a3734', 0.6);
    for (const [q, nn] of [[quad(P(-g, -w, h0), P(g, -w, h0), P(g, -w, h1), P(-g, -w, h1)), [t[0], 0, t[1]]], [quad(P(-g, w, h0), P(g, w, h0), P(g, w, h1), P(-g, w, h1)), [-t[0], 0, -t[1]]], [quad(P(-g, -w, h1), P(g, -w, h1), P(g, w, h1), P(-g, w, h1)), [0, -1, 0]]]) add('Door lining', lining, q, () => nn);
    const leaf = plain('Door leaf', '#7a5a3c', 0.6), e = 0.022, y1 = h1 - 0.02, k0 = -w + 0.01, k1 = w - 0.01;
    d.leaf = [];
    for (const [q, nn] of [[quad(P(e, k0, h0), P(e, k1, h0), P(e, k1, y1), P(e, k0, y1)), [n[0], 0, n[1]]], [quad(P(-e, k0, h0), P(-e, k1, h0), P(-e, k1, y1), P(-e, k0, y1)), [-n[0], 0, -n[1]]], [quad(P(-e, k1, h0), P(e, k1, h0), P(e, k1, y1), P(-e, k1, y1)), [t[0], 0, t[1]]]]) { add('Door leaf', leaf, q, () => nn); prims.at(-1).door = d; }
  }
  log('office doors cut:', DOORS.length, 'through', cut, 'faces');
}

// Roof: her three discs leave a wedge open above the middle volume; her plans (p.9, p.11) roof it. Same
// material and same height as the discs, so it reads as one surface.
{
  const roof = prims.find((p) => p.mat.getName() === 'Roof terracotta').mat, soffit = prims.find((p) => /^Wood_34__Beams_4$/.test(p.mat.getName())).mat;
  const D = { admin: [16.9, -22.8], lobby: [28.4, -27.6], exhibit: [35.4, -20.9] };
  const P = [[D.admin[0] + 3.6, D.admin[1] - 0.8], D.lobby, [D.exhibit[0] - 3.6, D.exhibit[1] - 1.7], [D.exhibit[0] - 5.9, -19.6], [D.admin[0] + 6.4, -19.6]];
  const fan = (y, up) => P.slice(1, -1).flatMap((_, i) => { const t = [P[0], P[i + 1], P[i + 2]].map(([x, z]) => [x, y, z]); return up ? [t[0], t[2], t[1]] : t; });
  add('Roof wedge', roof, fan(7.405, true), () => [0, 1, 0]);
  const under = fan(7.31, false); add('Roof wedge soffit', soffit, under, () => [0, -1, 0]);
  prims.at(-1).uv = Float32Array.from(under.flatMap(([x, , z]) => [x / 1.2, z / 1.2]));
}

// The statue plaza (x -19 to 27.75). In her model it stands about 1.84 m up and the streets climb to meet it; that ground
// is not in her export, and the site draws the plaza level with the street (park-ground.mjs). Everything standing on the
// plaza comes down with it, each group by the height of the ground it had. The timber screen's stone base
// (0.6 m, renders "perspectives (2)" and "(3)") is missing from the export as well, and is added under its slats.
// `check-floating.mjs` tests the result.
{
  const STREET = 0.012;
  const GROUPS = [   // x0, x1, y0, y1, z0, z1, down by
    ['timber screen', 0, 18.7, 2.35, 5.6, 7.3, 15.9, 1.84 - STREET],
    ['statue', -5.1, 1.8, 1.8, 9.1, 1.3, 8.2, 1.84 - STREET],
    ['walkway on Alcalde Jose', 6.6, 30.7, 0.78, 0.9, 19.9, 22, 0.78],      // the rest of this walkway lies at 0.02-0.10 m
    ['railing on F. Concepcion', 8.5, 22.8, 0.98, 2.5, -4.6, -1.2, 0.91],   // stands on the painted walkway (top 0.09 m)
    ['bollards on F. Concepcion', -19.5, 8.5, 0.98, 2.2, -4.6, -4.3, 1 - STREET],
    ['timber boards in the park', 224.5, 225, 2.2, 5.4, 13.4, 14.1, 0.82],   // hang in her file too; the lawn is at 1.46 m
    ['bollards on Alcalde Jose', -19.5, -7, 0.98, 2.2, 21.5, 22, 1 - STREET],
  ];
  const moved = new Map(), v = new Vector3(), e = 0.02;
  const groupOf = (lo, hi) => GROUPS.find(([, ...b]) => [0, 1, 2].every((k) => lo[k] > b[k * 2] - e && hi[k] < b[k * 2 + 1] + e));
  const count = (g, n) => moved.set(g[0], (moved.get(g[0]) ?? 0) + n);
  for (const p of prims) p.mats = p.mats.map((M) => {
    const b = box(p, M), g = groupOf(b.lo, b.hi);
    if (g) { count(g, p.idx.length / 3); return new Matrix4().makeTranslation(0, -g[7], 0).multiply(M); }
    if (p.mats.length > 1 || !GROUPS.some(([, ...q]) => [0, 1, 2].every((k) => b.lo[k] < q[k * 2 + 1] && b.hi[k] > q[k * 2]))) return M;
    const inv = M.clone().invert(), lowered = [];   // part of a larger mesh: only the faces that lie inside a group
    for (let t = 0; t < p.idx.length; t += 3) {
      const id = [0, 1, 2].map((k) => p.idx[t + k]), w = id.map((i) => v.fromArray(p.pos, i * 3).applyMatrix4(M).toArray());
      const f = groupOf([0, 1, 2].map((k) => Math.min(...w.map((q) => q[k]))), [0, 1, 2].map((k) => Math.max(...w.map((q) => q[k]))));
      if (!f) continue;
      count(f, 1);
      lowered.push([t, w.map((q) => v.set(q[0], q[1] - f[7], q[2]).applyMatrix4(inv).toArray())]);
    }
    for (const [t, pos] of lowered) {   // with corners of their own
      const n = p.pos.length / 3, id = [0, 1, 2].map((k) => p.idx[t + k]), more = (arr, w, get) => { const o = new Float32Array(arr.length + w * 3); o.set(arr); id.forEach((i, k) => o.set(get(i, k), arr.length + w * k)); return o; };
      if (p.nor) p.nor = more(p.nor, 3, (i) => p.nor.slice(i * 3, i * 3 + 3));
      if (p.uv) p.uv = more(p.uv, 2, (i) => p.uv.slice(i * 2, i * 2 + 2));
      p.pos = more(p.pos, 3, (i, k) => pos[k]); for (let k = 0; k < 3; k++) p.idx[t + k] = n + k;
    }
    return M;
  });
  for (const [name] of GROUPS) { if (!moved.has(name)) throw new Error(`plaza: nothing found for "${name}"`); log('plaza:', name, 'lowered,', moved.get(name), 'faces'); }

  // the base follows the slats: their south-west end, the corner, the north side, the east side
  const line = [[0.24, 12.13], [3.85, 7.54], [18.5, 7.54], [18.5, 13.73]], half = 0.15, top = 2.45 - 1.84 + STREET, tris = [], nors = [];
  const quad = (a, b, c, d, n) => { tris.push(a, b, c, a, c, d); for (let i = 0; i < 6; i++) nors.push(n); };
  const dir = line.slice(1).map((q, i) => { const d = [q[0] - line[i][0], q[1] - line[i][1]], l = Math.hypot(...d); return [d[0] / l, d[1] / l]; });
  const edge = (sgn) => line.map((q, i) => {   // the line moved sideways, mitred at the corners
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(dir.length - 1, i)], n = [-(a[1] + b[1]), a[0] + b[0]], l = Math.hypot(...n), k = (sgn * half) / ((n[0] * -b[1] + n[1] * b[0]) / l);
    return [q[0] + (n[0] / l) * k, q[1] + (n[1] / l) * k];
  });
  const L = edge(1), R = edge(-1), at = (q, y) => [q[0], y, q[1]];
  for (let i = 0; i < dir.length; i++) {
    const n = [-dir[i][1], 0, dir[i][0]];
    quad(at(L[i], 0), at(L[i + 1], 0), at(L[i + 1], top), at(L[i], top), n);
    quad(at(R[i + 1], 0), at(R[i], 0), at(R[i], top), at(R[i + 1], top), n.map((v) => -v));
    quad(at(L[i], top), at(L[i + 1], top), at(R[i + 1], top), at(R[i], top), [0, 1, 0]);
  }
  for (const [i, s] of [[0, -1], [line.length - 1, 1]]) { const d = dir[Math.min(i, dir.length - 1)]; quad(at(L[i], 0), at(R[i], 0), at(R[i], top), at(L[i], top), [d[0] * s, 0, d[1] * s]); }
  let c = 0;
  add('Timber screen base', plain('Timber screen base', '#8d7d70', 0.95), tris, () => nors[c++]);
}

/* --------------------------------------- double faces, simplification */
let twins = 0;
for (const p of prims) {
  const q = new Map(), key = (i) => { const o = i * 3; return `${Math.round(p.pos[o] * 1e4)},${Math.round(p.pos[o + 1] * 1e4)},${Math.round(p.pos[o + 2] * 1e4)}`; };
  const out = [];
  for (let t = 0; t < p.idx.length; t += 3) {
    const id = [p.idx[t], p.idx[t + 1], p.idx[t + 2]], ks = id.map(key);
    if (ks[0] === ks[1] || ks[1] === ks[2] || ks[0] === ks[2]) continue;
    const k = ks.sort().join('|');
    if (q.has(k)) { twins += p.mats.length; continue; }
    q.set(k, 1); out.push(...id);
  }
  p.idx = Uint32Array.from(out);
}
// The swings hang on chains of 3 cm links, which the next step would drop, leaving the seats in the air: a thin rod
// takes the place of each chain.
{
  const chains = [];
  for (const p of prims) {
    if (p.mat.getName() !== 'Material__12') continue;
    for (const M of p.mats) {
      const b = box(p, M); if (Math.max(...b.s) > 0.06 || b.lo[1] < 2.2 || b.hi[1] > 3.75) continue;
      let c = chains.find((q) => Math.hypot(q.x - b.c[0], q.z - b.c[2]) < 0.08);
      if (!c) chains.push(c = { x: b.c[0], z: b.c[2], y0: 9, y1: 0 });
      c.y0 = Math.min(c.y0, b.lo[1]); c.y1 = Math.max(c.y1, b.hi[1]);
    }
  }
  const hung = chains.filter((c) => c.y1 - c.y0 > 1);
  addRods('Swing chains', plain('Swing chains', '#8d9094', 0.5), hung.map((c) => [c.x, c.z, c.y0, c.y1]), 0.008);
  log('swing chains:', hung.length);
}
// screws, key labels, cable clips: under TINY metres across, never seen from eye height
const TINY = Number(process.env.TINY || 0.04); let specks = 0;
for (let i = prims.length - 1; i >= 0; i--) { const p = prims[i]; if (p.fixed) continue; if (Math.max(...box(p, p.mats[0]).s) < TINY) { specks += (p.idx.length / 3) * p.mats.length; prims.splice(i, 1); } }
log('parts under 4 cm dropped:', specks, 'triangles');
log('double and empty faces dropped:', twins, '->', Math.round(drawn()));

// Repeating textures: move each part's coordinates next to zero. They ran to hundreds of repeats, and Draco rounds
// them to a fixed number of steps over the whole range, which smeared the green wall into stripes.
for (const p of prims) {
  if (!p.uv) continue;
  for (const k of [0, 1]) { let lo = Infinity, hi = -Infinity; for (let i = k; i < p.uv.length; i += 2) { lo = Math.min(lo, p.uv[i]); hi = Math.max(hi, p.uv[i]); } const o = lo >= -0.02 && hi <= 1.02 ? 0 : Math.round((lo + hi) / 2); if (o) for (let i = k; i < p.uv.length; i += 2) p.uv[i] -= o; }
}

/** Allowed deviation in metres. Architecture keeps its shape to a millimetre. */
const FOLIAGE = /Howea|_25_Mint|stjalp|Component_(196|201)\b|leaf/i;
/** How thick the material of a part is: volume over surface gives a rope's or a board's thickness, whatever its overall size. */
function thickness(p, M) {
  let V = 0, A = 0; const a = new Vector3(), b = new Vector3(), c = new Vector3(), x = new Vector3();
  for (let t = 0; t < p.idx.length; t += 3) {
    a.fromArray(p.pos, p.idx[t] * 3).applyMatrix4(M); b.fromArray(p.pos, p.idx[t + 1] * 3).applyMatrix4(M).sub(a); c.fromArray(p.pos, p.idx[t + 2] * 3).applyMatrix4(M).sub(a);
    x.copy(b).cross(c); A += x.length() / 2; V += a.sub(ORIGIN).dot(x) / 6;
  }
  return A ? (4 * Math.abs(V)) / A : 0;
}
const ORIGIN = new Vector3(), SLIM = Number(process.env.SLIM || 6), SOFT = Number(process.env.SOFT || 1.3);
function tolerance(p, b) {
  ORIGIN.fromArray(b.c);
  const slim = Math.min(thickness(p, p.mats[0]) / SLIM, ...b.s.filter((v) => v > 0.002).map((v) => v / 6));
  return Math.min(toleranceFor(p, b), Math.max(0.0006, slim));
}
function toleranceFor(p, b) {
  const size = Math.max(...b.s), home = inBuilding(b.c[0], b.c[2]);
  if (p.mat.getName() === 'material_182') return 0.0008;   // the curved reception desk
  if (p.name === '元件_1') return 0.001;                  // the climbing net: its thin ropes hold its ends up
  if (FOLIAGE.test(p.name)) return 0.004;
  if (size > 6) return home ? 0.0008 : 0.004;     // walls, roofs, paths
  if (home) return (size > 1.2 ? 0.005 : 0.004) * SOFT;     // furniture and fittings
  return (size > 2 ? 0.008 : 0.005) * SOFT;                 // things out in the park
}
/** Turn neighbouring faces the same way (dropping one of two stored copies left them mixed). */
function orient(p) {
  const nF = p.idx.length / 3, edges = new Map(), ids = new Map();
  const v = Array.from(p.idx, (i) => { const o = i * 3, k = `${p.pos[o]},${p.pos[o + 1]},${p.pos[o + 2]}`; if (!ids.has(k)) ids.set(k, ids.size); return ids.get(k); });
  const key = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);
  for (let f = 0; f < nF; f++) for (let k = 0; k < 3; k++) { const e = key(v[f * 3 + k], v[f * 3 + ((k + 1) % 3)]); if (!edges.has(e)) edges.set(e, []); edges.get(e).push(f); }
  const goes = (f, a, b) => [0, 1, 2].some((k) => v[f * 3 + k] === a && v[f * 3 + ((k + 1) % 3)] === b);
  const done = new Uint8Array(nF);
  for (let first = 0; first < nF; first++) {
    if (done[first]) continue;
    done[first] = 1; const queue = [first];
    while (queue.length) {
      const f = queue.pop();
      for (let k = 0; k < 3; k++) {
        const a = v[f * 3 + k], b = v[f * 3 + ((k + 1) % 3)], pair = edges.get(key(a, b));
        if (pair.length !== 2) continue;
        const g = pair[0] === f ? pair[1] : pair[0];
        if (done[g]) continue;
        done[g] = 1; queue.push(g);
        if (goes(g, a, b)) for (const arr of [p.idx, v]) { const t = arr[g * 3 + 1]; arr[g * 3 + 1] = arr[g * 3 + 2]; arr[g * 3 + 2] = t; }   // neighbours run a shared edge in opposite directions
      }
    }
  }
}

/** Normals from the faces: smooth across edges flatter than 38 degrees, sharp across the rest. */
function creaseNormals(p) {
  const nF = p.idx.length / 3, fn = new Float32Array(nF * 3), a = new Vector3(), b = new Vector3(), c = new Vector3(), at = new Map();
  for (let f = 0; f < nF; f++) {
    a.fromArray(p.pos, p.idx[f * 3] * 3); b.fromArray(p.pos, p.idx[f * 3 + 1] * 3).sub(a); c.fromArray(p.pos, p.idx[f * 3 + 2] * 3).sub(a); b.cross(c).toArray(fn, f * 3);
    for (let k = 0; k < 3; k++) { const o = p.idx[f * 3 + k] * 3, key = `${p.pos[o]},${p.pos[o + 1]},${p.pos[o + 2]}`; if (!at.has(key)) at.set(key, []); at.get(key).push(f); }
  }
  const pos = [], nor = [], uv = [], idx = [], seen = new Map(), cos = Math.cos((38 * Math.PI) / 180);
  for (let f = 0; f < nF; f++) for (let k = 0; k < 3; k++) {
    const i = p.idx[f * 3 + k], o = i * 3, key = `${p.pos[o]},${p.pos[o + 1]},${p.pos[o + 2]}`;
    a.fromArray(fn, f * 3); const la = a.length() || 1, n = new Vector3();
    for (const g of at.get(key)) { b.fromArray(fn, g * 3); const lb = b.length() || 1, d = a.dot(b) / (la * lb); if (d > cos) n.add(b); }
    n.normalize();
    const vk = `${i};${n.x.toFixed(2)},${n.y.toFixed(2)},${n.z.toFixed(2)}`;
    if (!seen.has(vk)) { seen.set(vk, pos.length / 3); pos.push(p.pos[o], p.pos[o + 1], p.pos[o + 2]); nor.push(n.x, n.y, n.z); if (p.uv) uv.push(p.uv[i * 2], p.uv[i * 2 + 1]); }
    idx.push(seen.get(vk));
  }
  p.pos = Float32Array.from(pos); p.nor = Float32Array.from(nor); p.uv = p.uv ? Float32Array.from(uv) : null; p.idx = Uint32Array.from(idx);
}
for (const p of prims) {
  if (p.fixed || p.idx.length < 24) continue;
  const b = box(p, p.mats[0]), tol = tolerance(p, b), size = Math.max(...b.s), textured = !!p.mat.getBaseColorTexture() && !!p.uv;
  const object = size <= 6;      // furniture, plants, equipment: rejoin facets, shade from the simplified faces
  const map = new Map(), remap = new Uint32Array(p.pos.length / 3), keep = [];
  for (let i = 0; i < remap.length; i++) {
    const k = [0, 1, 2].map((j) => Math.round(p.pos[i * 3 + j] * 5e3)).join() + (object || !p.nor ? '' : ';' + [0, 1, 2].map((j) => Math.round(p.nor[i * 3 + j] * 20)).join()) + (textured ? `;${Math.round(p.uv[i * 2] * 500)},${Math.round(p.uv[i * 2 + 1] * 500)}` : '');
    if (!map.has(k)) { map.set(k, keep.length); keep.push(i); }
    remap[i] = map.get(k);
  }
  const pick = (a, n) => { if (!a) return null; const o = new Float32Array(keep.length * n); keep.forEach((i, k) => { for (let j = 0; j < n; j++) o[k * n + j] = a[i * n + j]; }); return o; };
  p.pos = pick(p.pos, 3); p.nor = pick(p.nor, 3); p.uv = textured ? pick(p.uv, 2) : null; p.idx = p.idx.map((i) => remap[i]);
  const world = new Vector3().setFromMatrixScale(p.mats[0]).toArray().reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  const err = Math.min(0.2, tol / (MeshoptSimplifier.getScale(p.pos, 3) * world)), flags = !object ? [] : /^Cylinder00_1$/.test(p.name) ? ['Prune', 'Permissive'] : ['Prune'];
  if (textured) { p.idx = MeshoptSimplifier.simplifyWithAttributes(p.idx, p.pos, 3, p.uv, 2, [0.05, 0.05], null, 0, err, flags)[0]; } else p.idx = MeshoptSimplifier.simplify(p.idx, p.pos, 3, 0, err, flags)[0];
  if (object && p.idx.length) { orient(p); creaseNormals(p); }
}
log('simplified:', Math.round(drawn()));
if (process.env.TOP) prims.map((p) => [Math.round(p.idx.length / 3 * p.mats.length), p.idx.length / 3, p.mats.length, p.name, p.mat.getName()]).sort((a, b) => b[0] - a[0]).slice(0, 40).forEach((r) => console.log('   ', r.join('  ')));

/* ---------------------------------------------------------- picture atlas */
const small = new Map();   // texture -> true when every use is a small thing with UVs inside 0-1
for (const p of prims) {
  const t = p.mat.getBaseColorTexture(); if (!t) continue;
  if (p.mats.length >= 40) { small.set(t, false); continue; }   // instances keep their own picture
  const inside = p.uv && p.uv.every((u) => u > -0.02 && u < 1.02), tiny = Math.max(...box(p, p.mats[0]).s) < 3.2;
  small.set(t, (small.get(t) ?? true) && !!inside && tiny && p.mat.getAlphaMode() === 'OPAQUE');
}
const TILE = 256, GRID = 8, PAD = 3;
const tiles = [...small].filter(([, ok]) => ok).map(([t]) => t).slice(0, GRID * GRID);
const atlasAt = new Map(tiles.map((t, i) => [t, [i % GRID, Math.floor(i / GRID)]]));
const atlasPng = tiles.length ? await sharp({ create: { width: TILE * GRID, height: TILE * GRID, channels: 3, background: '#888' } }).composite(await Promise.all(tiles.map(async (t, i) => ({
  input: await sharp(Buffer.from(t.getImage())).removeAlpha().resize(TILE - PAD * 2, TILE - PAD * 2, { fit: 'fill' }).extend({ top: PAD, bottom: PAD, left: PAD, right: PAD, extendWith: 'copy' }).png().toBuffer(),
  left: (i % GRID) * TILE, top: Math.floor(i / GRID) * TILE,
})))).png().toBuffer() : null;
log('pictures in the atlas:', tiles.length);

/* --------------------------------------------------------------- merge */
const out = new Document(), buffer = out.createBuffer(), scene = out.createScene('rio-verde-center');
const texes = new Map(), texUse = new Map();
const copyTex = (t) => { if (!texes.has(t)) texes.set(t, out.createTexture(t.getName() || t.getURI()).setImage(t.getImage()).setMimeType(t.getMimeType())); return texes.get(t); };
const mats = new Map();
function outMaterial(p) {
  const m = p.mat, t = m.getBaseColorTexture(), blend = m.getAlphaMode() === 'BLEND', glow = m.getEmissiveFactor().some((v) => v > 0);
  let key;
  if (t && atlasAt.has(t)) key = 'Pictures';
  else if (t || blend || glow) key = `m:${m.getName()}:${m.getBaseColorFactor().map((v) => v.toFixed(2))}:${t ? t.getName() || t.getURI() : ''}`;
  else key = m.getMetallicFactor() > 0.4 ? 'Paint metal' : m.getRoughnessFactor() < 0.4 ? 'Paint gloss' : 'Paint';
  if (!mats.has(key)) {
    const o = out.createMaterial(key.startsWith('m:') ? m.getName() : key).setDoubleSided(true);
    if (key === 'Pictures') o.setBaseColorTexture(out.createTexture('atlas').setImage(new Uint8Array(atlasPng)).setMimeType('image/png')).setRoughnessFactor(0.8).setMetallicFactor(0);
    else if (key.startsWith('Paint')) o.setRoughnessFactor({ Paint: 0.82, 'Paint gloss': 0.28, 'Paint metal': 0.35 }[key]).setMetallicFactor(key === 'Paint metal' ? 0.8 : 0);
    else {
      o.setBaseColorFactor(m.getBaseColorFactor()).setRoughnessFactor(m.getRoughnessFactor()).setMetallicFactor(m.getMetallicFactor()).setAlphaMode(m.getAlphaMode()).setAlphaCutoff(m.getAlphaCutoff()).setEmissiveFactor(m.getEmissiveFactor());
      if (t) o.setBaseColorTexture(copyTex(t));
    }
    mats.set(key, o);
  }
  return [key, mats.get(key)];
}
const groups = new Map(), repeats = [];
for (const p of prims) {
  if (!p.idx.length) continue;
  // things repeated many times (slats, bollard feet, net links) stay instances: one draw call, stored once
  if (p.mats.length >= 40 && (p.idx.length / 3) * p.mats.length > 1500) { repeats.push(p); continue; }
  const [key, mat] = outMaterial(p), t = p.mat.getBaseColorTexture(), cell = t && atlasAt.get(t), used = [...new Set(p.idx)], back = new Map(used.map((i, k) => [i, k]));
  for (const M of p.mats) {
    const b = box(p, M), size = Math.max(...b.s);
    const wide = b.s[0] > 90;
    const region = p.door ? `door-${DOORS.indexOf(p.door)}` : inBuilding(b.c[0], b.c[2]) ? (size < 2.6 && b.c[1] < 6.6 ? 'inside' : 'shell') : wide ? 'park' : `park-${Math.max(0, Math.min(5, Math.floor((b.c[0] + 20) / 60)))}`;
    const id = `${region}|${key}`;
    if (!groups.has(id)) groups.set(id, { region, mat, key, pos: [], nor: [], uv: [], col: [], idx: [], n: 0 });
    const g = groups.get(id), N = new Matrix3().getNormalMatrix(M), v = new Vector3(), flip = M.determinant() < 0;
    if (t) texUse.set(t, Math.max(texUse.get(t) ?? 0, size));
    for (const i of used) {
      v.fromArray(p.pos, i * 3).applyMatrix4(M); g.pos.push(v.x, v.y, v.z);
      if (p.nor) v.fromArray(p.nor, i * 3).applyMatrix3(N).normalize(); else v.set(0, 1, 0); g.nor.push(v.x, v.y, v.z);
      if (t) { let u = p.uv?.[i * 2] ?? 0, w = p.uv?.[i * 2 + 1] ?? 0; if (cell) { const k = (TILE - PAD * 2) / TILE, o = PAD / TILE; u = (cell[0] + o + Math.min(1, Math.max(0, u)) * k) / GRID; w = (cell[1] + o + Math.min(1, Math.max(0, w)) * k) / GRID; } g.uv.push(u, w); }
      if (key.startsWith('Paint')) { const c = p.mat.getBaseColorFactor(); g.col.push(...c.slice(0, 3).map((q) => Math.round(q * 65535))); }
    }
    for (let k = 0; k < p.idx.length; k += 3) { const a = back.get(p.idx[k]), c = back.get(p.idx[k + 1]), d = back.get(p.idx[k + 2]); g.idx.push(g.n + a, g.n + (flip ? d : c), g.n + (flip ? c : d)); }
    g.n += used.length;
  }
}
const regions = new Map();
let tris = 0;
for (const g of groups.values()) {
  const acc = (type, arr, norm = false) => out.createAccessor().setType(type).setArray(arr).setNormalized(norm).setBuffer(buffer);
  const prim = out.createPrimitive().setMaterial(g.mat).setIndices(acc('SCALAR', g.n > 65535 ? Uint32Array.from(g.idx) : Uint16Array.from(g.idx)))
    .setAttribute('POSITION', acc('VEC3', Float32Array.from(g.pos))).setAttribute('NORMAL', acc('VEC3', Float32Array.from(g.nor)));
  if (g.uv.length) prim.setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(g.uv)));
  if (g.col.length) prim.setAttribute('COLOR_0', acc('VEC3', Uint16Array.from(g.col), true));
  if (!regions.has(g.region)) { const m = out.createMesh(g.region); regions.set(g.region, m); scene.addChild(out.createNode(g.region).setMesh(m)); }
  regions.get(g.region).addPrimitive(prim); tris += g.idx.length / 3;
}
const gpu = out.createExtension(ALL_EXTENSIONS.find((e) => e.EXTENSION_NAME === 'EXT_mesh_gpu_instancing')).setRequired(true);
for (const p of repeats) {
  const [key, base] = outMaterial(p), acc = (type, arr) => out.createAccessor().setType(type).setArray(arr).setBuffer(buffer);
  let mat = base;
  if (key.startsWith('Paint')) { const c = p.mat.getBaseColorFactor(), k = `${key} ${c.map((q) => q.toFixed(3))}`; if (!mats.has(k)) mats.set(k, base.clone().setName(key).setBaseColorFactor(c)); mat = mats.get(k); }
  const prim = out.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', Uint16Array.from(p.idx))).setAttribute('POSITION', acc('VEC3', p.pos)).setAttribute('NORMAL', acc('VEC3', p.nor));
  if (p.uv && p.mat.getBaseColorTexture()) prim.setAttribute('TEXCOORD_0', acc('VEC2', p.uv));
  const T = [], R = [], S = [], a = new Vector3(), q = new Quaternion(), b = new Vector3();
  for (const M of p.mats) { M.decompose(a, q, b); T.push(a.x, a.y, a.z); R.push(q.x, q.y, q.z, q.w); S.push(b.x, b.y, b.z); }
  const c = box(p, p.mats[0]).c;
  scene.addChild(out.createNode(inBuilding(c[0], c[2]) ? 'inside' : 'park').setMesh(out.createMesh().addPrimitive(prim)).setExtension('EXT_mesh_gpu_instancing',
    gpu.createInstancedMesh().setAttribute('TRANSLATION', acc('VEC3', Float32Array.from(T))).setAttribute('ROTATION', acc('VEC4', Float32Array.from(R))).setAttribute('SCALE', acc('VEC3', Float32Array.from(S)))));
  tris += (p.idx.length / 3) * p.mats.length;
}
log(`repeated parts kept as instances: ${repeats.length}`);
log(`merged: ${groups.size + repeats.length} draw calls, ${tris} triangles;`, [...regions].map(([k, m]) => `${k} ${m.listPrimitives().length}`).join(', '));

/* ----------------------------------------------------- textures, write */
// a texture is as large as the thing it covers needs: 1024 px on walls and floors, 256-512 px on small things
for (const [t, o] of texes) {
  const use = texUse.get(t) ?? 1, px = use > 5 ? 1024 : use > 1.6 ? 512 : 256;
  const im = sharp(Buffer.from(t.getImage())), meta = await im.metadata();
  o.setImage(new Uint8Array(await im.resize(Math.min(px, meta.width), Math.min(px, meta.height), { fit: 'fill' }).webp({ quality: use > 5 ? 62 : 55, alphaQuality: 75, effort: 6 }).toBuffer())).setMimeType('image/webp');
}
await out.transform(dedup(), prune({ keepAttributes: true }), textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 66, pattern: /^atlas$/ }),
  draco({ method: 'edgebreaker', quantizePosition: Number(process.env.QP || 14), quantizeNormal: Number(process.env.QN || 7), quantizeTexcoord: Number(process.env.QT || 13), quantizeColor: 8 }));
await io.write(output, out);
const mb = (f) => (statSync(f).size / 1e6).toFixed(2);
log(`${mb(input)} MB -> ${mb(output)} MB (textures ${(out.getRoot().listTextures().reduce((n, t) => n + t.getImage().byteLength, 0) / 1e6).toFixed(2)} MB)`);
