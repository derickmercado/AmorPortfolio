// Optimise the converted SketchUp export for the web without simplifying the architecture.
//
//   node scripts/sketchup/4-optimize.mjs <out_dir>/model.gltf public/models/rio-verde-center.glb [draco|meshopt]
//
// - Roofs, openings, the black band, railings, chairs and lounge seats keep every triangle.
// - Only components flagged `heavy` by 3-dae-to-gltf.py (interior furniture over 25,000 triangles)
//   are simplified, each on its own, so the tolerance is a fraction of that object's size
//   (a few millimetres), never of the whole site.
// - Her lobby planter is about 207,000 placed leaves: they are thinned and scaled up (FOLIAGE).
// - Small objects out in the park are simplified by 1% of their own size.
// - The park's raised ground, which her export does not contain, is built from her own surfaces
//   (park-ground.mjs); everything in the park is checked against it (report: work/fix/ground-report.txt)
//   and the site's trees and bushes (src/viewer/rio/planting.json) are set on it.
// - Repeated components (chairs, tables, lamps, leaves) become GPU instances; everything else is
//   merged per material to keep draw calls low.
// - Textures: WebP, at most TEX px (512 px for small objects). Geometry: Draco (default; about half
//   the size of Meshopt here, because her UVs run outside 0-1 and cannot be quantised) or Meshopt.
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import {
  dedup, draco, flatten, instance, join, meshopt, prune, quantize, reorder, simplifyPrimitive, textureCompress, weld,
} from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import draco3d from 'draco3dgltf';
import sharp from 'sharp';
import { statSync } from 'node:fs';
import { fixMaterials } from './materials.mjs';
import { addParkGround } from './park-ground.mjs';
import { readFileSync, writeFileSync } from 'node:fs';

const [input, output, codec = 'draco'] = process.argv.slice(2);
const TEX = Number(process.env.TEX || 1024);
const HEAVY_ERROR = Number(process.env.HEAVY_ERROR || 0.012);   // of each object's own size: about 1 cm on a 70 cm chair

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(), 'draco3d.encoder': await draco3d.createEncoderModule(),
  'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder,
});
const t = Date.now();
const log = (...a) => console.log(`[${((Date.now() - t) / 1000).toFixed(0).padStart(4)} s]`, ...a);
const doc = await io.read(input);
const root = doc.getRoot();
const tris = () => root.listNodes().reduce((n, node) => {
  const m = node.getMesh(); if (!m) return n;
  const k = node.getExtension('EXT_mesh_gpu_instancing')?.listAttributes()[0]?.getCount() ?? 1;
  return n + k * m.listPrimitives().reduce((s, p) => s + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0);
}, 0);
log('read', root.listNodes().length, 'nodes,', root.listMeshes().length, 'meshes,', tris(), 'triangles');

// 1. planting inside the building: her lobby planter alone is about 207,000 placed leaves
//    (`stjalp`, `Component_196`). Keep one leaf in `keep`, scaled up so the planter stays full.
const FOLIAGE = { stjalp: [16, 2.2, 0.25], Component_196: [8, 1.8, 0.05], _25_Mint_1_: [3, 1.35, 0.05] };
const counts = {};
for (const node of root.listNodes()) {
  const f = FOLIAGE[node.getName()]; if (!f) continue;
  const i = counts[node.getName()] = (counts[node.getName()] ?? 0) + 1;
  if ((i - 1) % f[0]) { node.dispose(); continue; }
  const s = node.getScale(); node.setScale([s[0] * f[1], s[1] * f[1], s[2] * f[1]]);
}
log('planter foliage kept:', Object.entries(counts).map(([k, n]) => `${k} ${Math.ceil(n / FOLIAGE[k][0])} of ${n}`).join(', '));

// White Enscape people (Leo_Standing_001, Lea_003__Sitting, ...) that the converter's people filter
// missed, Enscape light markers (glowing white blobs), and a 3D Warehouse credit note modelled as
// 3D text ("This statue was... tribute to all...").
const DROP = /(_Standing|_Sitting|__Walking|_Skateboard)(_\d+)?$|^(This_statue_was|tribute_to_all|their_models_onl|_3D_Warehouse|Enscape\.)/;
let dropped = 0;
for (const node of root.listNodes()) if (DROP.test(node.getName())) { node.dispose(); dropped++; }
log('people and credit text removed:', dropped, 'nodes');

// 1b. the park's raised ground (not in her export), and everything in the park checked against it
const PLANTING = 'src/viewer/rio/planting.json';
const planting = JSON.parse(readFileSync(PLANTING, 'utf8'));
const ground = addParkGround(doc, log, { planting });
writeFileSync(PLANTING, JSON.stringify(planting));
writeFileSync(process.env.GROUND_REPORT || 'work/fix/ground-report.txt',
  ['Objects that rested on nothing, and what was done:', ...ground.hanging, '', 'Below the ground:', ...ground.buried, '', 'Trees and bushes re-seated:', ...ground.plantMoves].join('\n'));

// 2. weld, then simplify only the heavy furniture, mesh by mesh
await doc.transform(weld());
const BUILDING = { x: [7, 46], z: [-33, -10] };
const inBuilding = (b) => b.max[0] > BUILDING.x[0] && b.min[0] < BUILDING.x[1] && b.max[2] > BUILDING.z[0] && b.min[2] < BUILDING.z[1];
// Seating is never simplified, however heavy: office chairs (A2020, Leap), the armchair (koltuk),
// the curved lounge sofa (Spin-Curvo, Modulo) and the lounge pieces in the exhibition drum.
const SEATING = /chair|seat|sofa|couch|bench|stool|koltuk|A2020|leap|Spin-Curvo|^Modulo|^Component_(14[1-3]|150|22[3-5])$|^Cylinder00_1$/i;
const target = new Map();   // mesh -> error, relative to that mesh's own size
const keep = new Set();
for (const node of root.listNodes()) {
  const m = node.getMesh(); if (!m) continue;
  if (SEATING.test(node.getName())) { keep.add(m); target.delete(m); }
}
for (const node of root.listNodes()) {
  const m = node.getMesh(); if (!m || target.has(m) || keep.has(m)) continue;
  const name = node.getName();
  if (FOLIAGE[name]) { target.set(m, FOLIAGE[name][2]); continue; }
  if (node.getExtras()?.heavy) { target.set(m, HEAVY_ERROR); continue; }
  // small objects out in the park (benches, playground spheres, rings): 1% of their own size
  const b = getBounds(node);
  const size = Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]);
  if (!inBuilding(b) && size < 4) target.set(m, 0.01);
}
let before = 0, after = 0;
for (const [mesh, error] of target) {
  for (const prim of mesh.listPrimitives()) {
    const n0 = (prim.getIndices()?.getCount() ?? 0) / 3;
    if (n0 < 60) continue;
    simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: 0, error, lockBorder: false });
    before += n0; after += (prim.getIndices()?.getCount() ?? 0) / 3;
  }
}
log(`simplified per object: ${target.size} meshes (heavy furniture, planter leaves, small park objects), ${before} -> ${after} triangles`);

if (process.env.BREAKDOWN) {
  const by = new Map();
  for (const node of root.listNodes()) {
    const m = node.getMesh(); if (!m) continue;
    const n = m.listPrimitives().reduce((s, p) => s + (p.getIndices()?.getCount() ?? 0) / 3, 0);
    const k = node.getName() + (node.getExtras()?.heavy ? ' (heavy)' : '');
    const e = by.get(k) ?? [0, 0]; e[0] += n; e[1]++; by.set(k, e);
  }
  log('triangles drawn by component:', [...by].sort((a, b) => b[1][0] - a[1][0]).slice(0, 30).map(([k, [n, c]]) => `${k}: ${n} (x${c})`).join('\n  '));
}

// 3. materials from her renders (roof terracotta, clear glass, paving scale...)
fixMaterials(doc, log);

// 4. instances for repeats, merge the rest per material
await doc.transform(dedup(), instance({ min: Number(process.env.INST_MIN || 3) }), flatten(), join({ keepNamed: false }), prune());
const inst = root.listNodes().filter((n) => n.getExtension('EXT_mesh_gpu_instancing'));
log('after instancing and merging:', root.listNodes().length, 'nodes,', root.listMeshes().length, 'meshes,',
  inst.length, 'instanced meshes,', tris(), 'triangles drawn');

// 5. textures and geometry compression
// TIFF and BMP textures are not re-encoded by textureCompress (it only reads PNG/JPEG/WebP): turn them into PNG first
for (const t of root.listTextures()) {
  const uri = t.getURI().toLowerCase(), img = t.getImage();
  if (!img || !/\.(tif|tiff|bmp)$/.test(uri)) continue;
  const b = Buffer.from(img);
  let input = b, raw;
  if (uri.endsWith('.bmp')) {   // uncompressed 24/32-bit BMP, bottom-up rows
    const off = b.readUInt32LE(10), w = b.readInt32LE(18), h = Math.abs(b.readInt32LE(22)), bpp = b.readUInt16LE(28) / 8;
    const row = Math.ceil((w * bpp) / 4) * 4, px = Buffer.alloc(w * h * 3);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const s = off + (h - 1 - y) * row + x * bpp, d = (y * w + x) * 3;
      px[d] = b[s + 2]; px[d + 1] = b[s + 1]; px[d + 2] = b[s];
    }
    input = px; raw = { width: w, height: h, channels: 3 };
  }
  t.setImage(new Uint8Array(await sharp(input, raw ? { raw } : {}).png().toBuffer())).setMimeType('image/png').setURI(t.getURI().replace(/\.\w+$/, '.png'));
}
// large surfaces keep 1024 px; everything else (small objects, furniture) 512 px
const BIG = /Wood_34|Beams|Tile|Tiles|Herringbone|Pavement|Veneer|Slat|Blacktop|Concrete|Stone|Grass|Aluminium|Wood_Floor/i;
for (const t of root.listTextures()) t.setName(t.getName() || t.getURI());
await doc.transform(
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEX, TEX], quality: 80, pattern: BIG }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [TEX / 2, TEX / 2], quality: 78 }),
);
// Draco rounds positions to a grid over each mesh's extent. Meshes merged per material span the
// 340 m site, where the default 14 bits is a 2 cm grid: enough to tear thin faces and make the
// black band's stacked faces fight. 16 bits keeps it near 5 mm.
if (codec === 'draco') await doc.transform(draco({ method: 'edgebreaker', quantizePosition: 16, quantizeNormal: 10, quantizeTexcoord: 12 }));
else await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(output, doc);
log('wrote', output, (statSync(output).size / 1e6).toFixed(2), 'MB with', codec);
