// Her model (public/models/rio-verde-center.glb) as one bounding-volume tree in site coordinates,
// for ray tests in the checking scripts (seat-planting.mjs, check-tour.mjs). Each vertex keeps the
// name of its material, so a hit can tell grass from paving.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import draco3d from 'draco3dgltf';
import { MeshoptDecoder } from 'meshoptimizer';
import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

/** `only(nodeName)` limits the tree to some parts of the model. */
export async function loadModelBVH(GLB = 'public/models/rio-verde-center.glb', only = () => true) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'draco3d.decoder': await draco3d.createDecoderModule(), 'meshopt.decoder': MeshoptDecoder });
  const doc = await io.read(GLB);
  const chunks = [], chunkMat = [], matNames = [];
  let total = 0;
  const m = new Matrix4(), mi = new Matrix4(), v = new Vector3(), q = new Quaternion(), s = new Vector3();
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh || !only(node.getName())) continue;
    const world = new Matrix4().fromArray(node.getWorldMatrix());
    const inst = node.getExtension('EXT_mesh_gpu_instancing');
    const mats = [];
    if (inst) {
      const T = inst.getAttribute('TRANSLATION'), R = inst.getAttribute('ROTATION'), S = inst.getAttribute('SCALE');
      const n = (T ?? R ?? S).getCount();
      for (let i = 0; i < n; i++) {
        v.fromArray(T ? T.getElement(i, []) : [0, 0, 0]); q.fromArray(R ? R.getElement(i, []) : [0, 0, 0, 1]); s.fromArray(S ? S.getElement(i, []) : [1, 1, 1]);
        mats.push(world.clone().multiply(mi.compose(v, q, s)));
      }
    } else mats.push(world);
    for (const prim of mesh.listPrimitives()) {
      const pos = prim.getAttribute('POSITION');
      if (!pos) continue;
      const idx = prim.getIndices();
      const count = idx ? idx.getCount() : pos.getCount();
      for (const M of mats) {
        const out = new Float32Array(count * 3);
        for (let k = 0; k < count; k++) {
          v.fromArray(pos.getElement(idx ? idx.getScalar(k) : k, [])).applyMatrix4(M);
          out[k * 3] = v.x; out[k * 3 + 1] = v.y; out[k * 3 + 2] = v.z;
        }
        chunks.push(out); total += out.length;
        const name = prim.getMaterial()?.getName() ?? '';
        if (!matNames.includes(name)) matNames.push(name);
        chunkMat.push(matNames.indexOf(name));
      }
    }
  }
  const all = new Float32Array(total);
  const matOf = new Uint16Array(total / 3);   // material of each vertex
  let o = 0;
  chunks.forEach((c, i) => { all.set(c, o); matOf.fill(chunkMat[i], o / 3, (o + c.length) / 3); o += c.length; });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(all, 3));
  const bvh = new MeshBVH(geo, { maxDepth: 64 });
  return { bvh, matNames, matOf, triangles: total / 9, positions: all };
}
