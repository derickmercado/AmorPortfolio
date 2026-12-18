// The park's raised ground, which her SketchUp export does not contain.
//
// Her park stands about 1.5 m above the streets: serpentine paths (tops 1.45-1.60 m), lawns, the
// fountain pool (1.48 m), the playground and timber decks, with stepped terraces down to both
// streets and grass planters along the edges. The slab they all stand on is not in her file (only
// eight edge planters' grass slabs are, IfcSlab "...GRASS_Floor-Grnd-Susp..."). Without it all of
// the park hangs in the air above the street.
//
// This builds that ground from her own surfaces: every 0.5 m cell of the park gets a solid column
// whose top is 1.46 m (her lawn level), or 2 cm under any lower surface of hers there
// (terrace steps, a sunken grass strip), so nothing of hers is buried or left hanging. The sides
// close down to street level: pale plinth and timber cladding (render p.22), open where her
// terraces step down to the street and at the two parking ramps, whose slopes are added here.
// It also checks everything in the park against the new ground (see addParkGround).
import { getBounds } from '@gltf-transform/core';

export const PARK = {
  x0: 27.75, x1: 322, zN: -2.75, zS: 20.25, top: 1.46,   // her lawns 1.46-1.47 m; most park objects stand at 1.46-1.48 m
  plaza: { x0: -19.1, x1: 27.75 },  // the statue plaza at the west end stays at street level
};
// her two openings in the park's edge with no surface inside: the parking ramps (legend 2, 7 on p.9)
export const RAMPS = [
  { x0: 235, x1: 240.5, zStreet: PARK.zN, zTop: 5.25 },   // from F. Concepcion
  { x0: 309, x1: 314.5, zStreet: PARK.zS, zTop: 12.75 },  // from Alcalde Jose
];
const G = 0.5, X0 = 26, X1 = 324, Z0 = -5, Z1 = 22;
const NX = Math.round((X1 - X0) / G), NZ = Math.round((Z1 - Z0) / G);
const STEP_MATS = /^__auto_(18|2)$/;   // her terrace steps and the sloped walk along Alcalde Jose
const ix = (x) => Math.floor((x - X0) / G), iz = (z) => Math.floor((z - Z0) / G);
const cx = (i) => X0 + (i + 0.5) * G, cz = (j) => Z0 + (j + 0.5) * G;
const inFoot = (x, z) => x > PARK.x0 && x < PARK.x1 && z > PARK.zN && z < PARK.zS;
const rampAt = (x, z) => RAMPS.find((r) => x > r.x0 && x < r.x1 && z > Math.min(r.zStreet, r.zTop) && z < Math.max(r.zStreet, r.zTop));

/** Top surfaces of her model in the park, as layers per 0.5 m cell (heights and materials). */
function rasterise(doc) {
  const layers = Array.from({ length: NX * NZ }, () => []);
  const tmp = [0, 0, 0];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh(); if (!mesh) continue;
    const b = getBounds(node);
    if (b.max[0] < X0 || b.min[0] > X1 || b.max[2] < Z0 || b.min[2] > Z1 || b.min[1] > 10) continue;
    const w = node.getWorldMatrix();
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION'), idx = prim.getIndices();
      const mat = prim.getMaterial()?.getName() ?? '';
      const n = idx ? idx.getCount() : pos.getCount();
      const P = [];
      for (let k = 0; k < n; k++) {
        pos.getElement(idx ? idx.getScalar(k) : k, tmp);
        P.push([w[0] * tmp[0] + w[4] * tmp[1] + w[8] * tmp[2] + w[12], w[1] * tmp[0] + w[5] * tmp[1] + w[9] * tmp[2] + w[13], w[2] * tmp[0] + w[6] * tmp[1] + w[10] * tmp[2] + w[14]]);
      }
      for (let t = 0; t + 2 < P.length; t += 3) {
        const [a, c, d] = [P[t], P[t + 1], P[t + 2]];
        const ux = c[0] - a[0], uy = c[1] - a[1], uz = c[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = Math.hypot(nx, ny, nz); if (len < 1e-9 || Math.abs(ny) / len < 0.35) continue; // walls and steep faces are not tops
        const i0 = Math.max(0, ix(Math.min(a[0], c[0], d[0]))), i1 = Math.min(NX - 1, ix(Math.max(a[0], c[0], d[0])));
        const j0 = Math.max(0, iz(Math.min(a[2], c[2], d[2]))), j1 = Math.min(NZ - 1, iz(Math.max(a[2], c[2], d[2])));
        const det = ux * vz - uz * vx; if (Math.abs(det) < 1e-12) continue;
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const px = cx(i) - a[0], pz = cz(j) - a[2];
          const s = (px * vz - pz * vx) / det, q = (ux * pz - uz * px) / det;
          if (s < -1e-6 || q < -1e-6 || s + q > 1 + 1e-6) continue;
          layers[j * NX + i].push({ y: a[1] + s * uy + q * vy, mat, node });
        }
      }
    }
  }
  for (const l of layers) l.sort((p, q) => q.y - p.y);
  return layers;
}

/** Height of the new ground in every cell (0 outside the raised park). */
function groundHeights(layers) {
  const top = new Float32Array(NX * NZ), kind = new Array(NX * NZ).fill(null);
  const stepCols = { north: new Set(), south: new Set() };
  for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) {
    const z = cz(j), l = layers[j * NX + i];
    if (l.some((p) => STEP_MATS.test(p.mat) && p.y < PARK.top)) {
      if (z < 0.5) stepCols.north.add(i); else if (z > 17) stepCols.south.add(i);
    }
  }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = cx(i), z = cz(j), k = j * NX + i;
    if (!inFoot(x, z) || rampAt(x, z)) continue;
    const below = layers[k].filter((p) => p.y > 0.2 && p.y < PARK.top);    // her surfaces lower than the slab
    if (below.length) { top[k] = Math.max(...below.map((p) => p.y)) - 0.02; kind[k] = 'support'; continue; }
    if (stepCols.north.has(i) && z < 0.25) { top[k] = z < -1.0 ? 0.25 : 0; kind[k] = 'step'; continue; } // her bottom step is missing
    if (stepCols.south.has(i) && z > 17.25) { top[k] = 0; kind[k] = null; continue; }
    top[k] = PARK.top;
    const pool = x > 68.5 && x < 132.5 && z > 5.5 && z < 12;
    const plaza = x > 66 && x < 135 && z > 3.5 && z < 14;
    kind[k] = pool ? 'darkpave' : plaza ? 'pave' : 'lawn';
  }
  return { top, kind };
}

/** Quads into per-material arrays (positions, normals, uvs in metres). */
class Builder {
  constructor() { this.buf = new Map(); }
  quad(mat, a, b, c, d, uvScale = 1) {   // a b c d counter-clockwise seen from the front
    const e = this.buf.get(mat) ?? { p: [], n: [], uv: [] }; this.buf.set(mat, e);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
    const uvOf = (p) => (Math.abs(ny) > 0.7 ? [p[0] / uvScale, p[2] / uvScale] : [(p[0] + p[2]) / uvScale, p[1] / uvScale]);
    for (const p of [a, b, c, a, c, d]) { e.p.push(...p); e.n.push(nx, ny, nz); e.uv.push(...uvOf(p)); }
  }
}

function buildGeometry(top, kind) {
  const B = new Builder();
  const T = (i, j) => (i < 0 || j < 0 || i >= NX || j >= NZ ? 0 : top[j * NX + i]);
  const outside = (i, j) => !inFoot(cx(i), cz(j)) || !!rampAt(cx(i), cz(j));
  const TOPMAT = { lawn: 'Park lawn', pave: 'Park paving', darkpave: 'Park dark paving', support: 'Park plinth', step: 'Park plinth' };
  // tops, merged along x where height and surface agree
  for (let j = 0; j < NZ; j++) {
    let i = 0;
    while (i < NX) {
      const k = j * NX + i; if (top[k] <= 0.001) { i++; continue; }
      let e = i + 1; while (e < NX && top[j * NX + e] === top[k] && kind[j * NX + e] === kind[k]) e++;
      const y = top[k], xa = X0 + i * G, xb = X0 + e * G, za = Z0 + j * G, zb = za + G;
      B.quad(TOPMAT[kind[k]] ?? 'Park lawn', [xa, y, zb], [xb, y, zb], [xb, y, za], [xa, y, za], kind[k] === 'lawn' ? 2 : 1.2);
      i = e;
    }
  }
  // sides: wherever a column stands higher than its neighbour; outer faces get the plinth and cladding
  const side = (mat, a, b, y0, y1) => { if (y1 - y0 > 0.002) B.quad(mat, [a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]); };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const y = top[j * NX + i]; if (y <= 0.001) continue;
    const xa = X0 + i * G, xb = xa + G, za = Z0 + j * G, zb = za + G;
    for (const [di, dj, a, b] of [[0, -1, [xb, za], [xa, za]], [0, 1, [xa, zb], [xb, zb]], [-1, 0, [xa, za], [xa, zb]], [1, 0, [xb, zb], [xb, za]]]) {
      const ny = T(i + di, j + dj); if (ny >= y - 0.001) continue;
      if (outside(i + di, j + dj) && y > 1.4) { side('Park plinth', a, b, ny, Math.min(0.45, y)); side('Park cladding', a, b, Math.max(ny, 0.45), y); }
      else side('Park plinth', a, b, ny, y);
    }
  }
  // the parking ramps: a slope from the street to the park, between the park's own side walls
  for (const r of RAMPS) {
    const yS = 0.02, yT = PARK.top;
    const zS = r.zStreet, zT = r.zTop;
    const dir = Math.sign(zT - zS); // facing up the slope
    if (dir > 0) B.quad('Park ramp', [r.x0, yS, zS], [r.x1, yS, zS], [r.x1, yT, zT], [r.x0, yT, zT], 1.5);
    else B.quad('Park ramp', [r.x1, yS, zS], [r.x0, yS, zS], [r.x0, yT, zT], [r.x1, yT, zT], 1.5);
  }
  // street-level paving across the whole park and the statue plaza, so no street grass shows inside it
  B.quad('Park street paving', [PARK.plaza.x0, 0.012, PARK.zS], [PARK.x1, 0.012, PARK.zS], [PARK.x1, 0.012, PARK.zN], [PARK.plaza.x0, 0.012, PARK.zN], 1.2);
  return B;
}

export function addParkGround(doc, log, { planting } = {}) {
  const root = doc.getRoot();
  const t0 = Date.now();
  const layers = rasterise(doc);
  const { top, kind } = groundHeights(layers);

  // Check her objects in the park against the ground. Her objects are made of many pieces (a bench's
  // seat and legs, a rail's posts), so nothing is moved: a piece rests when the ground or a surface of
  // hers lies within 2 cm under any cell of its footprint. Pieces within 30 cm over the ground that rest
  // on nothing, and pieces whose top is under the ground, are reported. (Raising the ground under a
  // piece was tried and dropped: under a large playground frame it buried the small pieces beside it.)
  const raised = [], hanging = [], buried = [];
  const pieces = [];
  for (const n of root.listNodes()) {
    if (!n.getMesh() || n.getParentNode()) continue;
    const b = getBounds(n);
    const mx = (b.min[0] + b.max[0]) / 2, mz = (b.min[2] + b.max[2]) / 2;
    if (!inFoot(mx, mz) || b.max[1] - b.min[1] > 8) continue;
    const y0 = b.min[1], k = iz(mz) * NX + ix(mx);
    const cells = [];
    for (let i = ix(b.min[0]); i <= ix(b.max[0]); i++) for (let j = iz(b.min[2]); j <= iz(b.max[2]); j++) if (i >= 0 && j >= 0 && i < NX && j < NZ) cells.push(j * NX + i);
    if (b.max[1] < top[k] - 0.02 && kind[k] !== 'support') buried.push(`${n.getName()} at ${mx.toFixed(1)}, ${mz.toFixed(1)} (top ${b.max[1].toFixed(2)} m)`);
    const rests = cells.some((c) => Math.abs(y0 - top[c]) <= 0.02 || layers[c].some((p) => p.node !== n && Math.abs(p.y - y0) <= 0.02));
    pieces.push({ n, b, mx, mz, y0, rests, gap: y0 - Math.max(...cells.map((c) => top[c])) });
  }
  // touching pieces make one object (a bench is a seat, a frame and legs): an object rests when any piece does
  const parent = pieces.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  // big pieces (paths, lawns, decks over 6 m across) touch nearly everything: they rest on their own but never join objects
  const small = (p) => Math.max(p.b.max[0] - p.b.min[0], p.b.max[2] - p.b.min[2]) < 6;
  const order = pieces.map((_, i) => i).filter((i) => small(pieces[i])).sort((p, q) => pieces[p].b.min[0] - pieces[q].b.min[0]);
  for (let a = 0; a < order.length; a++) {
    const A = pieces[order[a]].b;
    for (let c = a + 1; c < order.length && pieces[order[c]].b.min[0] <= A.max[0] + 0.02; c++) {
      const C = pieces[order[c]].b;
      if (C.min[2] <= A.max[2] + 0.02 && C.max[2] >= A.min[2] - 0.02 && C.min[1] <= A.max[1] + 0.02 && C.max[1] >= A.min[1] - 0.02) parent[find(order[a])] = find(order[c]);
    }
  }
  const objects = new Map();
  pieces.forEach((p, i) => { const r = find(i); const o = objects.get(r) ?? { rests: false, low: p, names: new Set(), parts: [] }; o.rests ||= p.rests; if (p.y0 < o.low.y0) o.low = p; o.names.add(p.n.getName()); o.parts.push(p); objects.set(r, o); });
  // An object standing at park level but resting on nothing is lowered whole (every piece together).
  // One at the street edge (her sloped walk, an edge planter) gets the ground raised under it instead,
  // so it stays in line with the rest of her edge.
  for (const o of objects.values()) {
    const p = o.low;
    if (o.rests || p.gap <= 0.02 || p.gap > 0.3) continue;
    const what = `${[...o.names].slice(0, 2).join(' + ')} at ${p.mx.toFixed(1)}, ${p.mz.toFixed(1)}`;
    if (p.y0 >= 1.3) {
      for (const q of o.parts) { const t = q.n.getTranslation(); q.n.setTranslation([t[0], t[1] - p.gap, t[2]]); }
      hanging.push(`${what}: lowered ${(p.gap * 100).toFixed(0)} cm onto the ground (${o.parts.length} pieces)`);
    } else {
      for (let i = ix(p.b.min[0]); i <= ix(p.b.max[0]); i++) for (let j = iz(p.b.min[2]); j <= iz(p.b.max[2]); j++) {
        const kk = j * NX + i; if (kk >= 0 && kk < top.length && inFoot(cx(i), cz(j)) && top[kk] < p.y0) { top[kk] = p.y0; kind[kk] = kind[kk] ?? 'step'; }
      }
      hanging.push(`${what}: ground raised ${(p.gap * 100).toFixed(0)} cm under it (to ${p.y0.toFixed(2)} m)`);
    }
  }
  const B = buildGeometry(top, kind);

  // planter boxes under her eight grass slabs (0.2 m slabs at 1.79-2.01 m), down to the street
  const slabs = root.listNodes().filter((n) => n.getMesh()?.listPrimitives().some((p) => p.getMaterial()?.getName() === 'Grass_Dark_Green_13'));
  for (const n of slabs) {
    const b = getBounds(n); const y = b.min[1];
    const [xa, xb, za, zb] = [b.min[0], b.max[0], b.min[2], b.max[2]];
    for (const [a, c] of [[[xb, za], [xa, za]], [[xa, zb], [xb, zb]], [[xa, za], [xa, zb]], [[xb, zb], [xb, za]]]) {
      B.quad('Park plinth', [a[0], 0, a[1]], [c[0], 0, c[1]], [c[0], y, c[1]], [a[0], y, a[1]]);
    }
  }

  // materials (her own textures where she has one)
  const byName = new Map(root.listMaterials().map((m) => [m.getName(), m]));
  const texOf = (name) => byName.get(name)?.getBaseColorTexture() ?? null;
  const srgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const mat = (name, hex, tex, rough = 0.95) => {
    const m = doc.createMaterial(name).setBaseColorFactor([...srgb(hex), 1]).setRoughnessFactor(rough).setMetallicFactor(0).setDoubleSided(true);
    if (tex) m.setBaseColorTexture(tex);
    return m;
  };
  const MATS = {
    'Park lawn': mat('Park lawn', '#ffffff', texOf('Grass_Dark_Green')),
    'Park paving': mat('Park paving', '#d4d2cd', null),
    'Park dark paving': mat('Park dark paving', '#ffffff', texOf('Tiles_03_1')),
    'Park plinth': mat('Park plinth', '#ebe8e1', null),
    'Park cladding': mat('Park cladding', '#ffffff', texOf('material_66'), 0.8),
    'Park ramp': mat('Park ramp', '#ffffff', texOf('Blacktop_Old_01'), 0.9),
    'Park street paving': mat('Park street paving', '#cfcbc3', null),
  };
  const buffer = root.listBuffers()[0];
  const mesh = doc.createMesh('park-ground');
  let tris = 0;
  for (const [name, e] of B.buf) {
    const acc = (arr, type) => doc.createAccessor().setArray(new Float32Array(arr)).setType(type).setBuffer(buffer);
    const prim = doc.createPrimitive().setAttribute('POSITION', acc(e.p, 'VEC3')).setAttribute('NORMAL', acc(e.n, 'VEC3'))
      .setMaterial(MATS[name]);
    if (MATS[name].getBaseColorTexture()) prim.setAttribute('TEXCOORD_0', acc(e.uv, 'VEC2'));
    mesh.addPrimitive(prim); tris += e.p.length / 9;
  }
  const node = doc.createNode('park-ground').setMesh(mesh);
  root.listScenes()[0].addChild(node);

  // ground under any point: the new slab, or a surface of hers it supports (planter grass, steps)
  const groundAt = (x, z, below = 9) => {
    const i = ix(x), j = iz(z); if (i < 0 || j < 0 || i >= NX || j >= NZ) return 0;
    const k = j * NX + i;
    const hers = layers[k].map((p) => p.y).filter((y) => y <= below + 0.02);
    return Math.max(top[k], 0, ...hers);
  };

  // her trees and bushes (drawn by the site) onto the ground under them
  const plantMoves = [];
  if (planting) for (const key of ['trees', 'bushes']) {
    planting[key] = planting[key].map(([x, y, z]) => {
      if (!inFoot(x, z)) return [x, y, z];
      const g = groundAt(x, z, y + 0.6);
      if (Math.abs(g - y) > 0.02) plantMoves.push(`${key.slice(0, -1)} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${y.toFixed(2)} -> ${g.toFixed(2)} m`);
      return [x, +g.toFixed(3), z];
    });
  }
  log(`park ground: ${tris} triangles, ${slabs.length} planter boxes, ${RAMPS.length} ramps (${((Date.now() - t0) / 1000).toFixed(0)} s); ${objects.size} objects checked; ` +
    `${hanging.length} pieces over it resting on nothing, ${buried.length} below it, ${plantMoves.length} trees/bushes re-seated`);
  return { raised, hanging, buried, plantMoves, groundAt };
}
