import { useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Raycaster, Vector3, type Mesh, type MeshStandardMaterial, type Object3D, type Plane } from 'three';
import type { InfoPoint } from './types';

/** Meshes that can hide a point: everything solid in the simplified model, not its glass. */
function solidParts(scene: Object3D): Mesh[] {
  const out: Mesh[] = [];
  scene.getObjectByName('massing')?.traverse((o) => { const m = o as Mesh; if (m.isMesh && !(m.material as MeshStandardMaterial).transparent) out.push(m); });
  return out;
}

/**
 * Moves the points' buttons (plain page elements over the canvas) to where they are on the model, and
 * hides each one that is behind the building or in the part a section cut has removed. Where two labels
 * would overlap, the later one shows its dot only.
 */
export function PointsRig({ points, layer, solid, planes }: { points: InfoPoint[]; layer: React.RefObject<HTMLElement | null>; solid?: Mesh[]; planes: Plane[] }) {
  const scene = useThree((s) => s.scene);
  const t = useMemo(() => ({ ray: new Raycaster(), p: new Vector3(), d: new Vector3() }), []);
  useFrame(({ camera, size }) => {
    const { ray, p, d } = t, blockers = solid ?? solidParts(scene), placed: Array<[number, number, number, number]> = [];
    (ray as Raycaster & { firstHitOnly: boolean }).firstHitOnly = !planes.length;
    points.forEach((pt, i) => {
      const el = layer.current?.children[i] as HTMLElement | undefined;
      if (!el) return;
      p.set(...pt.position);
      const dist = p.distanceTo(camera.position);
      ray.set(camera.position, d.copy(p).sub(camera.position).divideScalar(dist));
      ray.near = 0; ray.far = dist - Math.min(0.5, dist * 0.02);
      const hidden = planes.some((q) => q.distanceToPoint(p) < 0)
        || ray.intersectObjects(blockers, false).some((h) => planes.every((q) => q.distanceToPoint(h.point) >= 0));
      p.project(camera);
      const x = (p.x * 0.5 + 0.5) * size.width, y = (-p.y * 0.5 + 0.5) * size.height;
      const show = !hidden && p.z < 1 && x > 0 && x < size.width && y > 0 && y < size.height;
      el.classList.toggle('is-hidden', !show);
      el.inert = !show;
      if (!show) return;
      el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      const w = 34 + (el.dataset.label ?? '').length * 7.4;
      const clash = placed.some(([a, b, c]) => Math.abs(b - y) < 26 && x < a + c && a < x + w);
      el.classList.toggle('is-dot', clash || x + w > size.width);
      placed.push([x, y, clash ? 24 : w, 0]);
    });
  });
  return null;
}
