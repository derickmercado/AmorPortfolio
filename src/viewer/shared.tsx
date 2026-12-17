import { useMemo } from 'react';
import { Environment, Lightformer, Sky } from '@react-three/drei';
import { Color, ExtrudeGeometry, MeshStandardMaterial, Object3D, Path, Shape } from 'three';
import type { Vec3 } from './types';

export type Quality = 'high' | 'low';

export const SUN: Vec3 = [30, 24, 18];
export const SKY_COLOR = '#dbe6ee';

/** Daylight sky, image-based fill light and a sky/ground hemisphere. No network assets. */
export function Atmosphere({ quality, fog = [60, 190], skyDistance = 4500 }: { quality: Quality; fog?: [number, number]; skyDistance?: number }) {
  const sky = useMemo(() => new Color(SKY_COLOR), []);
  return (
    <>
      <fog attach="fog" args={[sky, fog[0], fog[1]]} />
      <color attach="background" args={[SKY_COLOR]} />
      <Sky sunPosition={SUN} turbidity={3.2} rayleigh={0.7} mieCoefficient={0.004} mieDirectionalG={0.8} distance={skyDistance} />
      <Environment resolution={quality === 'high' ? 256 : 64} frames={1} environmentIntensity={0.55}>
        <Lightformer intensity={1.6} color="#ffffff" position={[0, 20, 0]} rotation-x={Math.PI / 2} scale={[40, 40, 1]} />
        <Lightformer intensity={0.9} color="#dce9f5" position={[-25, 6, 10]} rotation-y={Math.PI / 2} scale={[40, 12, 1]} />
        <Lightformer intensity={0.6} color="#fff3e0" position={[25, 6, -10]} rotation-y={-Math.PI / 2} scale={[40, 12, 1]} />
        <Lightformer intensity={0.5} color="#c9d2c0" position={[0, -2, 0]} rotation-x={-Math.PI / 2} scale={[60, 60, 1]} />
      </Environment>
      <hemisphereLight args={['#e3edf6', '#9ea58b', 0.35]} />
    </>
  );
}

let leaves: MeshStandardMaterial[] | null = null;
let bark: MeshStandardMaterial | null = null;
export function plantMaterials() {
  leaves ??= [
    new MeshStandardMaterial({ color: '#7a9562', roughness: 0.95, flatShading: true }),
    new MeshStandardMaterial({ color: '#6a8754', roughness: 0.95, flatShading: true }),
  ];
  bark ??= new MeshStandardMaterial({ color: '#6b5a49', roughness: 1 });
  return { leaves, bark };
}

const CANOPY: Array<[number, number, number, number]> = [[0, 3.6, 0, 1.7], [0.9, 3.0, 0.4, 1.2], [-0.8, 3.2, -0.3, 1.25], [0.1, 4.4, -0.2, 1.1]];

/** Simple low-poly tree, about 6 m tall at scale 1. */
export function Tree({ position, scale = 1, variant = 0 }: { position: Vec3; scale?: number; variant?: number }) {
  const { leaves, bark } = plantMaterials();
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 1.3, 0]} material={bark} castShadow>
        <cylinderGeometry args={[0.12, 0.18, 2.6, 7]} />
      </mesh>
      {CANOPY.map(([dx, dy, dz, r], k) => (
        <mesh key={k} position={[dx, dy, dz]} material={leaves[(variant + k) % 2]} castShadow receiveShadow>
          <icosahedronGeometry args={[r, 1]} />
        </mesh>
      ))}
    </group>
  );
}

export function Shrub({ position, r = 0.5, variant = 0 }: { position: Vec3; r?: number; variant?: number }) {
  const { leaves } = plantMaterials();
  return (
    <mesh position={[position[0], position[1] + r * 0.7, position[2]]} scale={[1, 0.75, 1]} material={leaves[variant % 2]} castShadow receiveShadow>
      <icosahedronGeometry args={[r, 1]} />
    </mesh>
  );
}

/** Deterministic pseudo-random numbers, so planting is the same on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Ring (annulus) extruded upward: round walls, roof discs with an opening for a tree. */
export function ringGeometry(outer: number, inner: number, height: number, segments = 64) {
  const shape = new Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  if (inner > 0) {
    const hole = new Path();
    hole.absarc(0, 0, inner, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const g = new ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: segments });
  g.rotateX(-Math.PI / 2); // extrude along +y
  return g;
}

/** Warm sun with soft shadows, aimed at `centre` and covering ±extent metres. */
export function SunLight({ centre, extent, quality }: { centre: Vec3; extent: number; quality: Quality }) {
  const [cx, cy, cz] = centre;
  const k = extent / 30;
  const target = useMemo(() => new Object3D(), []);
  return (
    <>
    <primitive object={target} position={centre} />
    <directionalLight
      target={target}
      position={[cx + SUN[0] * k, cy + SUN[1] * k, cz + SUN[2] * k]}
      intensity={3.4}
      color="#fff6e8"
      castShadow
      shadow-mapSize={quality === 'high' ? [2048, 2048] : [1024, 1024]}
      shadow-bias={-0.0004}
      shadow-radius={quality === 'high' ? 5 : 3}
      shadow-blurSamples={12}
      shadow-normalBias={0.03}
      shadow-camera-left={-extent}
      shadow-camera-right={extent}
      shadow-camera-top={extent}
      shadow-camera-bottom={-extent}
      shadow-camera-near={1}
      shadow-camera-far={extent * 5}
    />
    </>
  );
}

/** Tree growing up through roof openings: tall bare trunk, crown above the opening (renders p.10, p.15). */
export function TallTree({ position, trunk = 8, crown = 1.9, variant = 0 }: { position: Vec3; trunk?: number; crown?: number; variant?: number }) {
  const { leaves, bark } = plantMaterials();
  const parts: Array<[number, number, number, number]> = [[0, 0.2, 0, 1], [0.7, -0.3, 0.3, 0.7], [-0.6, -0.15, -0.35, 0.72], [0.1, 0.65, -0.1, 0.62]];
  return (
    <group position={position}>
      <mesh position={[0, trunk / 2, 0]} material={bark} castShadow>
        <cylinderGeometry args={[0.12, 0.2, trunk, 7]} />
      </mesh>
      {parts.map(([dx, dy, dz, k], i) => (
        <mesh key={i} position={[dx * crown, trunk + dy * crown, dz * crown]} material={leaves[(variant + i) % 2]} castShadow receiveShadow>
          <icosahedronGeometry args={[crown * k, 1]} />
        </mesh>
      ))}
    </group>
  );
}

let fullLeaves: MeshStandardMaterial[] | null = null;
/** Fuller, smooth-shaded tree for the realistic look: layered crown in varied greens. */
export function LushTree({ position, scale = 1, variant = 0 }: { position: Vec3; scale?: number; variant?: number }) {
  fullLeaves ??= ['#4f7a35', '#5f8a3c', '#6e9846', '#46703a'].map((c) => new MeshStandardMaterial({ color: c, roughness: 0.9 }));
  const { bark } = plantMaterials();
  const r = seeded(variant * 97 + 13);
  const blobs = useMemo(() => Array.from({ length: 9 }, () => [(r() - 0.5) * 2.6, 3.1 + r() * 2.2, (r() - 0.5) * 2.6, 0.9 + r() * 0.8] as const), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group position={position} scale={scale} rotation-y={variant}>
      <mesh position={[0, 1.6, 0]} material={bark} castShadow>
        <cylinderGeometry args={[0.1, 0.2, 3.2, 8]} />
      </mesh>
      {blobs.map(([dx, dy, dz, rr], k) => (
        <mesh key={k} position={[dx, dy, dz]} material={fullLeaves![(variant + k) % 4]} castShadow receiveShadow>
          <icosahedronGeometry args={[rr, 2]} />
        </mesh>
      ))}
    </group>
  );
}
