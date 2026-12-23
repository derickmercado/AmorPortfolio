import { Line } from '@react-three/drei';
import { Ground, Shrubs, Trees } from '../shared';
import type { SiteProps, Vec3 } from '../types';
import { outline } from './houseData';

const TREES: Array<[number, number, number]> = [
  // [x, z, scale]: round the lot, never inside the building footprint
  [-4.5, 3, 1.1], [-6.5, 11, 0.9], [-3.5, -4, 1.2], [4, -6.5, 1], [12.5, -7, 1.3], [21, -3.5, 1],
  [24.5, 6.5, 1.15], [26.5, 13.5, 0.9], [18.6, 13.4, 0.6], [-10, 25.5, 1.2], [31, 26, 1.1], [17.5, -12, 1.2], [-14, -2, 1.3], [35, 2, 1.25],
];
const SHRUBS: Array<[number, number, number]> = [
  [7.4, 13.1, 0.42], [8.4, 13.2, 0.48], [9.4, 13.1, 0.4], [10.4, 13.2, 0.46], [16.6, 7.4, 0.5], [16.7, 8.5, 0.45], [17.4, 2.4, 0.6], [18.6, 3.4, 0.5], [18.7, 1.4, 0.55], [19, 11.6, 0.45],
];
const LOT: Vec3[] = [[0, 0.03, 0], [20, 0.03, 0], [20, 0.03, 15], [0, 0.03, 15], [0, 0.03, 0]];

/** Lot, road and planting round the house (property line and 10.0 m road from the ground floor plan, p.24). */
export function HouseSite({ quality }: SiteProps) {
  return (
    <group name="site">
      <Ground x={10} z={7.5} y={-0.02} color="#a9b48f" />
      <mesh rotation-x={-Math.PI / 2} position={[10, 0.004, 7.5]} receiveShadow><planeGeometry args={[20, 15]} /><meshStandardMaterial color="#c3c9ad" roughness={0.95} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[3.4, 0.012, 12.3]} receiveShadow><planeGeometry args={[6.8, 5.4]} /><meshStandardMaterial color="#d3cec5" roughness={0.95} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[10, 0.008, 20]} receiveShadow><planeGeometry args={[4000, 10]} /><meshStandardMaterial color="#97999a" roughness={0.9} /></mesh>
      <Line points={LOT} color="#7a6a5b" lineWidth={1.4} dashed dashSize={0.6} gapSize={0.35} />
      <Trees at={quality === 'low' ? TREES.slice(0, 9) : TREES} clear={outline} />
      <Shrubs at={SHRUBS} />
    </group>
  );
}
