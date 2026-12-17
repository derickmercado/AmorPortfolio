import { Line } from '@react-three/drei';
import type { Quality } from '../shared';
import { Shrub, Tree } from '../shared';
import type { Vec3 } from '../types';

/* ------------------------------------------------------------- planting */

const TREES: Array<[number, number, number]> = [
  // [x, z, scale]: around the lot, never inside the building footprint
  [-4.5, 3, 1.1], [-6.5, 11, 0.9], [-3.5, -4, 1.2], [4, -6.5, 1], [12.5, -7, 1.3], [21, -3.5, 1],
  [24.5, 6.5, 1.15], [26.5, 13.5, 0.9], [18.6, 13.4, 0.75], [-10, 22, 1.2], [31, 23, 1.1], [17.5, -12, 1.2],
  [-14, -2, 1.3], [35, 2, 1.25],
];
const SHRUBS: Array<[number, number, number]> = [
  [7.3, 12.85, 0.45], [8.4, 12.9, 0.5], [9.5, 12.85, 0.42], [10.6, 12.9, 0.5], [11.7, 12.85, 0.45],
  [15.3, 7.4, 0.5], [15.4, 8.6, 0.45], [15.3, 9.8, 0.5], [17.6, 2.4, 0.6], [1.0, 1.2, 0.55], [3.2, 0.8, 0.5],
];

function Planting({ quality }: { quality: Quality }) {
  const trees = quality === 'low' ? TREES.slice(0, 9) : TREES;
  return (
    <group name="planting">
      {trees.map(([x, z, s], i) => <Tree key={i} position={[x, 0, z]} scale={s} variant={i} />)}
      {SHRUBS.map(([x, z, r], i) => <Shrub key={`s${i}`} position={[x, 0, z]} r={r} variant={i} />)}
    </group>
  );
}

/* ----------------------------------------------------------------- site */

function Ground({ radius }: { radius: number }) {
  const line: Vec3[] = [[0, 0.03, 0], [20, 0.03, 0], [20, 0.03, 15], [0, 0.03, 15], [0, 0.03, 0]];
  return (
    <group name="site">
      <mesh rotation-x={-Math.PI / 2} position={[10, 0, 7.5]} receiveShadow>
        <circleGeometry args={[radius * 4, 64]} />
        <meshStandardMaterial color="#b4bc9f" roughness={1} />
      </mesh>
      {/* lot paving within the property line */}
      <mesh rotation-x={-Math.PI / 2} position={[10, 0.01, 7.5]} receiveShadow>
        <planeGeometry args={[20, 15]} />
        <meshStandardMaterial color="#dedad2" roughness={0.95} />
      </mesh>
      {/* 10.0 m road right of way in front of the lot */}
      <mesh rotation-x={-Math.PI / 2} position={[10, 0.015, 20]} receiveShadow>
        <planeGeometry args={[radius * 5, 10]} />
        <meshStandardMaterial color="#9a9c9c" roughness={0.9} />
      </mesh>
      <Line points={line} color="#7a6a5b" lineWidth={1.4} dashed dashSize={0.6} gapSize={0.35} />
    </group>
  );
}


/** Lot, road and planting around the house (property line and road width from p.24). */
export function HouseSite({ quality }: { quality: Quality }) {
  return (
    <>
      <Ground radius={28} />
      <Planting quality={quality} />
    </>
  );
}
