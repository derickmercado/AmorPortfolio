import { useEffect, useMemo, useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import type { Mesh } from 'three';
import gsap from 'gsap';
import type { ModelProps, Vec3 } from '../types';
import { seeded, Shrub, Tree, type Quality } from '../shared';
import { useClay } from '../clay';

/**
 * Modular Coffee Shop, simplified massing. The PDF gives no dimensions or scale,
 * so proportions are read from the plan and axonometric on p.29: a square service
 * module with a glazed front and curved corner, a roof slab, a black canopy with
 * seating to one side and the sign on the roof. Metres, origin at the deck corner.
 *
 * `parts` is the split used later for the separate-and-reassemble feature; it
 * follows the axonometric and is an interpretation, not her module definition.
 */

export interface Part { id: string; label: string; box: [number, number, number, number, number, number]; mat: string; lift: Vec3 }
export const PARTS: Part[] = [
  { id: 'deck', label: 'Base deck', box: [0, 0, 0, 9.5, 0.25, 7.5], mat: 'base', lift: [0, -0.6, 0] },
  { id: 'module', label: 'Service module', box: [1.6, 0.25, 1.4, 5.8, 3.1, 5.6], mat: 'wall', lift: [0, 0, 0] },
  { id: 'counter', label: 'Glazed service front', box: [1.6, 1.0, 5.6, 5.8, 2.7, 5.66], mat: 'glass', lift: [0, 0, 2.4] },
  { id: 'roof', label: 'Roof slab', box: [1.3, 3.1, 1.1, 6.1, 3.4, 5.9], mat: 'roof', lift: [0, 2.6, 0] },
  { id: 'canopy', label: 'Canopy', box: [5.8, 2.55, 3.2, 8.6, 2.75, 5.6], mat: 'dark', lift: [2.6, 1.2, 0] },
  { id: 'post', label: 'Canopy post', box: [8.4, 0.25, 5.4, 8.6, 2.55, 5.6], mat: 'dark', lift: [2.6, 0, 0] },
  { id: 'sign', label: 'Sign', box: [2.0, 3.4, 2.2, 2.9, 5.0, 2.4], mat: 'dark', lift: [-1.2, 3.4, -1.2] },
];

export function CoffeeMassing({ clippingPlanes, feature = 0 }: ModelProps) {
  const mats = useClay(clippingPlanes);
  const meshes = useRef<(Mesh | null)[]>([]);
  const first = useRef(true);
  const [labels, setLabels] = useState(false);

  // Separate: each part moves out along its own direction; reassemble: back to place.
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const out = feature > 0.5;
    if (!out) setLabels(false);
    PARTS.forEach((p, i) => {
      const m = meshes.current[i];
      if (!m) return;
      const [x0, y0, z0, x1, y1, z1] = p.box;
      const to = { x: (x0 + x1) / 2 + (out ? p.lift[0] : 0), y: (y0 + y1) / 2 + (out ? p.lift[1] : 0), z: (z0 + z1) / 2 + (out ? p.lift[2] : 0) };
      gsap.killTweensOf(m.position);
      if (first.current || reduced) m.position.set(to.x, to.y, to.z);
      else gsap.to(m.position, { ...to, duration: 1.1, delay: (out ? i : PARTS.length - i) * 0.08, ease: 'power3.inOut' });
    });
    if (out) window.setTimeout(() => setLabels(true), first.current || reduced ? 0 : 1300);
    first.current = false;
  }, [feature]);

  return (
    <group name="massing">
      {PARTS.map((p, i) => {
        const [x0, y0, z0, x1, y1, z1] = p.box;
        return (
          <mesh
            key={p.id}
            name={p.id}
            // position is set once here and then animated; a position prop would reset it on re-render
            ref={(m) => {
              meshes.current[i] = m;
              if (m && !m.userData.placed) { m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.userData.placed = true; }
            }}
            material={mats[p.mat]}
            castShadow
            receiveShadow
          >
            <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
            {labels && p.id !== 'post' && (
              <Html position={[0, (y1 - y0) / 2 + 0.35, 0]} center zIndexRange={[15, 10]}>
                <span className="part-label">{p.label}</span>
              </Html>
            )}
          </mesh>
        );
      })}
    </group>
  );
}

export function CoffeeSite({ quality }: { quality: Quality }) {
  const mats = useClay([]);
  const trees = useMemo(() => {
    const rnd = seeded(11);
    const out: Array<[number, number, number]> = [];
    while (out.length < (quality === 'high' ? 26 : 14)) {
      const x = -24 + rnd() * 58, z = -22 + rnd() * 50;
      if (x > -4 && x < 14 && z > -4 && z < 13) continue;
      out.push([x, z, 1.1 + rnd() * 0.6]);
    }
    return out;
  }, [quality]);
  return (
    <group name="site">
      <mesh rotation-x={-Math.PI / 2} position={[5, 0, 4]} material={mats.grass} receiveShadow><planeGeometry args={[400, 400]} /></mesh>
      {/* park path beside the kiosk */}
      <mesh rotation-x={-Math.PI / 2} position={[5, 0.01, 11]} material={mats.paving} receiveShadow><planeGeometry args={[80, 3.2]} /></mesh>
      {trees.map(([x, z, s], i) => <Tree key={i} position={[x, 0, z]} scale={s} variant={i} />)}
      {[[0.6, 6.8], [9.0, 0.8], [0.5, 0.7]].map(([x, z], i) => <Shrub key={i} position={[x, 0, z]} r={0.45} variant={i} />)}
    </group>
  );
}
