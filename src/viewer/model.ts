import { BufferGeometry, Mesh, type Group, type InstancedMesh, type MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { acceleratedRaycast, computeBoundsTree } from 'three-mesh-bvh';

// Bounding-volume trees make each ray test a few hundred triangles instead of hundreds of thousands.
BufferGeometry.prototype.computeBoundsTree = computeBoundsTree as unknown as typeof BufferGeometry.prototype.computeBoundsTree; // the library's two declarations differ in name only
Mesh.prototype.raycast = acceleratedRaycast;

export interface Model { scene: Group; meshes: Mesh[]; /** Walls, floors and ground, for walking and for hiding points behind them. */ solid: Mesh[] }
const loaded = new Map<string, Promise<Model>>();

/** Download a model once, reporting real progress (0 to 1), and keep it for the visit. */
export function loadModel(url: string, onProgress: (share: number) => void): Promise<Model> {
  const known = loaded.get(url);
  if (known) { known.then(() => onProgress(1), () => {}); return known; }
  const job = (async () => {
    const res = await fetch(url);
    if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`);
    const total = Number(res.headers.get('content-length')) || 5e6, chunks: Uint8Array[] = [];
    let got = 0;
    for (const reader = res.body.getReader(); ;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length; onProgress(Math.min(0.95, (got / total) * 0.95));
    }
    const bytes = new Uint8Array(got);
    let at = 0; for (const c of chunks) { bytes.set(c, at); at += c.length; }
    const draco = new DRACOLoader().setDecoderPath('/draco/');
    const { scene } = await new GLTFLoader().setDRACOLoader(draco).parseAsync(bytes.buffer, '');
    draco.dispose();
    const meshes: Mesh[] = [], solid: Mesh[] = [];
    let t = performance.now();
    scene.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
    for (const m of meshes) {
      const mat = m.material as MeshStandardMaterial, region = regionOf(m);
      m.castShadow = !mat.transparent && region !== 'inside'; m.receiveShadow = true;
      if ((m as InstancedMesh).isInstancedMesh) (m as InstancedMesh).computeBoundingSphere();
      if (/^(shell|park)/.test(region)) {
        if (!(m as InstancedMesh).isInstancedMesh) solid.push(m);
        m.geometry.computeBoundsTree();
        if (performance.now() - t > 40) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); }   // let the page breathe
      }
    }
    onProgress(1);
    return { scene, meshes, solid };
  })();
  loaded.set(url, job);
  job.catch(() => loaded.delete(url));
  return job;
}

/** The part of the model a mesh belongs to (named by scripts/sketchup/5-lighten.mjs). */
export function regionOf(m: Mesh): string {
  for (let o: Mesh['parent'] | Mesh = m; o; o = o.parent) if (/^(shell|inside|park|door)/.test(o.name)) return o.name;
  return '';
}
