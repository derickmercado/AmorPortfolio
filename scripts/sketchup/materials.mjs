// Material corrections for her SketchUp export, matched to her Enscape renders (PDF pp. 5, 10, 13-15).
// Runs inside 4-optimize.mjs before instancing, while every placement is still its own node.
import { getBounds } from '@gltf-transform/core';

/** The visitor's center in the site frame (metres): x 9-44, z -31 to -12. */
const BUILDING = { x: [7, 46], z: [-33, -10] };
const srgb = (hex) => {
  const v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return v.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
};
const inBuilding = (b) => b.min[0] > BUILDING.x[0] && b.max[0] < BUILDING.x[1] && b.min[2] > BUILDING.z[0] && b.max[2] < BUILDING.z[1];

export function fixMaterials(doc, log = console.log) {
  const root = doc.getRoot();
  const byName = new Map(root.listMaterials().map((m) => [m.getName(), m]));
  const make = (name, hex, { rough = 0.8, alpha = 1, metal = 0 } = {}) => {
    const m = doc.createMaterial(name).setBaseColorFactor([...srgb(hex), alpha]).setRoughnessFactor(rough).setMetallicFactor(metal).setDoubleSided(true);
    if (alpha < 1) m.setAlphaMode('BLEND');
    return m;
  };

  // Roof top: terracotta in every render; the timber soffit underneath keeps its own material.
  const terracotta = make('Roof terracotta', '#b5643f', { rough: 0.85 });
  // Clear, lightly reflective glass (walls, deck railing, tabletops): the environment map gives the reflection.
  const glass = make('Glass clear', '#e4eef2', { rough: 0.12, alpha: 0.14 });   // a mirror-smooth rail showed the sun as a hard spot
  const tabletop = make('Glass tabletop', '#eef4f4', { rough: 0.1, alpha: 0.2 });
  const roofTop = byName.get('__Wood_Veneer_01_6');

  let roofed = 0, glazed = 0, tables = 0;
  for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const prims = mesh.listPrimitives();
    const uses = (re) => prims.some((p) => re.test(p.getMaterial()?.getName() ?? ''));
    if (!uses(/Wood_Veneer_01_6$|Glass|acrylic/)) continue;
    const b = getBounds(node);
    if (!inBuilding(b)) continue;
    // A mesh is shared by every placement, so give this node its own copy before changing materials.
    let own = null;
    for (const [i, p] of prims.entries()) {
      const name = p.getMaterial()?.getName() ?? '';
      let to = null;
      if (p.getMaterial() === roofTop && b.min[1] > 6.8) { to = terracotta; roofed++; }
      else if (/Translucent_Glass_(Tinted_[28]|Gray_6)$/.test(name) && b.max[1] - b.min[1] < 0.2 && b.min[1] > 4.5) { to = tabletop; tables++; }
      else if (/Glass|acrylic/.test(name)) { to = glass; glazed++; }
      if (!to) continue;
      own ??= mesh.clone();
      own.listPrimitives()[i].setMaterial(to);
    }
    if (own) node.setMesh(own);
  }
  log(`materials: roof top -> terracotta on ${roofed} parts, clear glass on ${glazed}, glass tabletops on ${tables}`);

  // Public bathrooms: her flagstone (Stone_01__Wall1) is only on the top of each base ring; the ring's
  // sides were left unpainted, so they came out plain white. Render p.16 shows flagstone all round.
  const stone = byName.get('Stone_01__Wall1');
  let rings = 0;
  if (stone) for (const node of root.listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || !mesh.listPrimitives().some((p) => p.getMaterial() === stone)) continue;
    const b = getBounds(node);
    if (b.max[1] - b.min[1] > 1.6) continue;   // only the low base ring
    const c = [(b.min[0] + b.max[0]) / 2, (b.min[2] + b.max[2]) / 2];
    const w = node.getWorldMatrix();
    let own = null;
    mesh.listPrimitives().forEach((p, i) => {
      if (p.getMaterial()?.getName() !== 'material') return;
      own ??= mesh.clone();
      const q = own.listPrimitives()[i];
      const pos = q.getAttribute('POSITION'), uv = new Float32Array(pos.getCount() * 2), v = [0, 0, 0];
      for (let k = 0; k < pos.getCount(); k++) {   // wrap the stone round the ring: about one texture per metre
        pos.getElement(k, v);
        const x = w[0] * v[0] + w[4] * v[1] + w[8] * v[2] + w[12], y = w[1] * v[0] + w[5] * v[1] + w[9] * v[2] + w[13], z = w[2] * v[0] + w[6] * v[1] + w[10] * v[2] + w[14];
        const r = Math.hypot(x - c[0], z - c[1]);
        uv[k * 2] = Math.atan2(z - c[1], x - c[0]) * r / 1.2; uv[k * 2 + 1] = y / 1.2;
      }
      q.setAttribute('TEXCOORD_0', doc.createAccessor().setArray(uv).setType('VEC2').setBuffer(root.listBuffers()[0]));
      q.setMaterial(stone);
    });
    if (own) { node.setMesh(own); rings++; }
  }
  log(`materials: bathroom base rings in flagstone: ${rings}`);

  // Ground-level materials around the building (to check the paving scale)
  if (process.env.REPORT_GROUND) {
    const seen = new Map();
    for (const node of root.listNodes()) {
      const mesh = node.getMesh(); if (!mesh) continue;
      const b = getBounds(node);
      if (b.max[1] > 0.6 || b.max[0] < -5 || b.min[0] > 60 || b.max[2] < -40 || b.min[2] > 0) continue;
      for (const p of mesh.listPrimitives()) {
        const n = p.getMaterial()?.getName();
        const a = (b.max[0] - b.min[0]) * (b.max[2] - b.min[2]);
        seen.set(n, (seen.get(n) ?? 0) + a);
      }
    }
    log('ground materials near the building (area of bounds, m2):', [...seen].sort((a, b) => b[1] - a[1]).slice(0, 15));
  }
}
