import { useMemo } from 'react';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, PlaneGeometry } from 'three';
import type { ModelProps } from '../types';
import { seeded, Tree, type Quality } from '../shared';
import { useClay } from '../clay';

/**
 * BGC Pulse Station, simplified massing. The PDF prints no dimensions or scale.
 * Proportions follow the plans (p.33: concourse below, two side platforms with the
 * tracks down the middle) and the elevations / sections (p.34: two levels on
 * columns, a raised wavy roof, wave bands across the long facade).
 * Metres, origin at the station centre; the track runs along x.
 */
export const STATION = { halfL: 42, halfW: 13, concourse: [7, 12.2] as const, platformY: 12.2, roofY: 18 };
export const TRACK = { y: 12.2, halfW: 4.2, from: -420, to: 420 };

function useWaveRoof() {
  return useMemo(() => {
    const g = new PlaneGeometry(STATION.halfL * 2 + 4, STATION.halfW * 2 + 4, 48, 24);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      // raised centre over the tracks, gentle wave along the length (cross section, p.34)
      p.setY(i, STATION.roofY + 1.6 * Math.exp(-((z / 5.5) ** 2)) + 0.35 * Math.sin(x * 0.18) * Math.exp(-((z / 9) ** 2)));
    }
    g.computeVertexNormals();
    return g as BufferGeometry;
  }, []);
}

/** Two wide wave bands across the long facade (front elevation, p.34): ribbons ~1.3 m tall. */
function useWaveBands() {
  return useMemo(() => [9.6, 14.4].map((y, k) => {
    const n = 160, h = 1.3, L = STATION.halfL, z = STATION.halfW + 0.35;
    const pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= n; i++) {
      const x = -L + (i / n) * L * 2;
      const yc = y + 0.7 * Math.sin(x * 0.2 + k * 1.4);
      pos.push(x, yc - h / 2, z, x, yc + h / 2, z);
      if (i < n) { const j = i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }), []);
}

/** White wing canopy over the entrance (hero render, p.31). */
function useEntranceCanopy() {
  return useMemo(() => {
    const g = new PlaneGeometry(22, 11, 22, 8);
    g.rotateX(-Math.PI / 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, 0.9 * Math.sin((x / 22) * Math.PI) - 0.12 * z); // gentle wing lifting at the middle, sloping outward
    }
    g.computeVertexNormals();
    return g;
  }, []);
}

export function BgcMassing({ clippingPlanes }: ModelProps) {
  const mats = useClay(clippingPlanes);
  const roof = useWaveRoof();
  const bands = useWaveBands();
  const canopy = useEntranceCanopy();
  const green = useMemo(() => new MeshStandardMaterial({ color: '#7d9566', roughness: 0.95 }), []);
  const white = useMemo(() => new MeshStandardMaterial({ color: '#f5f4f1', roughness: 0.6, side: DoubleSide }), []);
  const { halfL: L, halfW: W, concourse } = STATION;
  const cols = useMemo(() => {
    const out: Array<[number, number]> = [];
    for (let x = -L + 4; x <= L - 4; x += 12) for (const z of [-W + 2, -5, 5, W - 2]) out.push([x, z]);
    return out;
  }, [L, W]);
  return (
    <group name="massing">
      {cols.map(([x, z], i) => (
        <mesh key={i} position={[x, concourse[0] / 2, z]} material={mats.wall} castShadow receiveShadow>
          <boxGeometry args={[1.2, concourse[0], 1.2]} />
        </mesh>
      ))}
      {/* concourse level */}
      <mesh position={[0, (concourse[0] + concourse[1]) / 2, 0]} material={mats.wall} castShadow receiveShadow>
        <boxGeometry args={[L * 2, concourse[1] - concourse[0], W * 2]} />
      </mesh>
      {/* platforms either side of the tracks */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[0, STATION.platformY + 0.3, s * (TRACK.halfW + (W - TRACK.halfW) / 2)]} material={mats.light} receiveShadow castShadow>
            <boxGeometry args={[L * 2, 0.6, W - TRACK.halfW]} />
          </mesh>
          {/* slatted outer wall, as a solid band */}
          <mesh position={[0, STATION.platformY + 3, s * (W - 0.2)]} material={mats.wall} castShadow receiveShadow>
            <boxGeometry args={[L * 2, 5.4, 0.4]} />
          </mesh>
        </group>
      ))}
      {/* roof on posts */}
      <mesh geometry={roof} material={mats.roof} castShadow receiveShadow />
      {cols.filter(([, z]) => Math.abs(z) > 6).map(([x, z], i) => (
        <mesh key={`p${i}`} position={[x, (STATION.platformY + STATION.roofY) / 2, z * 0.95]} material={mats.light} castShadow>
          <cylinderGeometry args={[0.25, 0.25, STATION.roofY - STATION.platformY, 8]} />
        </mesh>
      ))}
      {bands.map((g, i) => <mesh key={`b${i}`} geometry={g} material={white} castShadow receiveShadow />)}
      {/* green planter strips along the facade (hero render, p.31) */}
      {[8.0, 12.6, 16.6].map((y) => (
        <mesh key={`g${y}`} position={[0, y, W + 0.75]} material={green} castShadow receiveShadow>
          <boxGeometry args={[L * 2 - 2, 0.55, 0.9]} />
        </mesh>
      ))}
      {/* lettering towers at the entrance: BGC and the logo tower (front elevation, p.34) */}
      {[-L + 9, 6].map((x, i) => (
        <group key={`t${i}`}>
          <mesh position={[x, 9.5, W + 1.0]} material={mats.dark} castShadow receiveShadow>
            <boxGeometry args={[3.2, 19, 1.8]} />
          </mesh>
          <mesh position={[x, 9.5, W + 1.95]} material={green} castShadow receiveShadow>
            <boxGeometry args={[0.5, 17, 0.12]} />
          </mesh>
        </group>
      ))}
      {/* entrance canopy on slim posts */}
      <mesh geometry={canopy} position={[L - 8, 6.2, W + 8]} material={white} castShadow receiveShadow />
      {[[-9, -4], [9, -4], [-9, 4], [9, 4]].map(([dx, dz]) => (
        <mesh key={`cp${dx}${dz}`} position={[L - 8 + dx, 3, W + 8 + dz]} material={mats.light} castShadow>
          <cylinderGeometry args={[0.15, 0.15, 6, 8]} />
        </mesh>
      ))}
    </group>
  );
}

/** Viaduct deck and piers along the track, with a simple three-car train at the platform. */
export function Viaduct({ trainX = 0 }: { trainX?: number }) {
  const mats = useClay([]);
  const piers = useMemo(() => {
    const out: number[] = [];
    for (let x = TRACK.from; x <= TRACK.to; x += 30) if (Math.abs(x) > STATION.halfL) out.push(x);
    return out;
  }, []);
  const deckLen = TRACK.to - TRACK.from;
  return (
    <group name="viaduct">
      <mesh position={[(TRACK.from + TRACK.to) / 2, TRACK.y - 0.6, 0]} material={mats.wall} castShadow receiveShadow>
        <boxGeometry args={[deckLen, 1.2, TRACK.halfW * 2]} />
      </mesh>
      {piers.map((x) => (
        <mesh key={x} position={[x, (TRACK.y - 1.2) / 2, 0]} material={mats.wall} castShadow receiveShadow>
          <boxGeometry args={[1.8, TRACK.y - 1.2, 2.4]} />
        </mesh>
      ))}
      {/* two tracks down the middle (platform level plan, p.33) */}
      {[-2.75, -1.25, 1.25, 2.75].map((z) => (
        <mesh key={z} position={[(TRACK.from + TRACK.to) / 2, TRACK.y + 0.08, z]} material={mats.dark}>
          <boxGeometry args={[deckLen, 0.16, 0.14]} />
        </mesh>
      ))}
      <group position={[trainX, TRACK.y, 2]}>
        {[-21, 0, 21].map((x) => (
          <mesh key={x} position={[x, 1.9, 0]} material={mats.light} castShadow receiveShadow>
            <boxGeometry args={[20, 3.4, 3]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

export function BgcSite({ quality }: { quality: Quality }) {
  const mats = useClay([]);
  const towers = useMemo(() => {
    const rnd = seeded(5);
    return Array.from({ length: quality === 'high' ? 9 : 5 }, (_, i) => {
      const x = -110 + i * 28 + rnd() * 10, z = -62 - rnd() * 40;
      return { x, z, w: 16 + rnd() * 10, d: 16 + rnd() * 10, h: 40 + rnd() * 90 };
    });
  }, [quality]);
  const trees = useMemo(() => {
    const rnd = seeded(9);
    return Array.from({ length: quality === 'high' ? 30 : 14 }, () => [-90 + rnd() * 180, 26 + rnd() * 34, 1 + rnd() * 0.5] as [number, number, number]);
  }, [quality]);
  return (
    <group name="site">
      <mesh rotation-x={-Math.PI / 2} position={[0, 0, 0]} material={mats.grass} receiveShadow><planeGeometry args={[900, 600]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.01, 0]} material={mats.road} receiveShadow><planeGeometry args={[900, 22]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.012, 20]} material={mats.paving} receiveShadow><planeGeometry args={[140, 14]} /></mesh>
      {/* neighbouring towers as plain context blocks (site analysis, p.32) */}
      {towers.map((t, i) => (
        <mesh key={i} position={[t.x, t.h / 2, t.z]} material={mats.base} castShadow receiveShadow>
          <boxGeometry args={[t.w, t.h, t.d]} />
        </mesh>
      ))}
      {trees.map(([x, z, s], i) => <Tree key={i} position={[x, 0, z]} scale={s} variant={i} />)}
      <Viaduct />
    </group>
  );
}
