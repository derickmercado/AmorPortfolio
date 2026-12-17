import { useEffect, useMemo, useRef } from 'react';
import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Shape, type Group, type Material } from 'three';
import gsap from 'gsap';
import type { ModelProps } from '../types';
import { ringGeometry, seeded, Shrub, TallTree, Tree, type Quality } from '../shared';
import { useClay } from '../clay';

/**
 * Rio Verde's Center, simplified massing. Frame (metres): the linear park runs
 * x 0→221 along Alcalde Jose (z 0→45), A. Mabini Street at x < 0, F. Concepcion at z < 0.
 * The 45 m × 221 m site and 9945 sqm are printed in the PDF (pp. 6, 9). The visitor's
 * center footprint (two circular volumes and a reception lobe, p.11) and the public
 * bathroom (two round blocks around planted cores, p.17) are placed and sized by
 * proportion from the site development plan: the PDF prints no diameters or heights.
 */

export interface Drum { x: number; z: number; r: number; core?: number }
export const VISITOR: { admin: Drum; lobby: Drum; exhibit: Drum } = {
  admin: { x: 20, z: -21, r: 7, core: 2.4 },   // administrative wing around a planted courtyard
  lobby: { x: 28.5, z: -25.5, r: 4.2 },        // reception / information
  exhibit: { x: 33.5, z: -16.5, r: 7.6, core: 1.6 }, // exhibition, resting lounge
};
export const BATH: Drum[] = [
  { x: 52, z: 19.5, r: 4.6, core: 1.4 },       // female toilet
  { x: 63.5, z: 27, r: 4.6, core: 1.4 },       // male toilet, PWD and utility rooms
];
const WALL_H = 4.2, DECK = 0.3, RAIL = 1.1, CANOPY_Y = 7.4, MIDDLE_H = 2.4;

/** Curved external stair wrapping the exhibition drum up to the roof deck (roof deck plan p.11, elevations p.13). */
function CurvedStair({ d, mats }: { d: Drum; mats: Record<string, Material> }) {
  const n = 22, rise = (WALL_H + DECK) / n, r = d.r + 1.05, start = -0.35, sweep = 1.9; // radians
  const step = useMemo(() => new BoxGeometry(1.5, rise, (sweep / n) * r + 0.05), [rise, r]);
  return (
    <group position={[d.x, 0, d.z]}>
      {Array.from({ length: n }, (_, i) => {
        const a = start + ((i + 0.5) / n) * sweep;
        return (
          <mesh key={i} geometry={step} position={[Math.cos(a) * r, rise * (i + 0.5), Math.sin(a) * r]} rotation-y={-a} material={mats.wall} castShadow receiveShadow />
        );
      })}
      {/* curved outer balustrade, as a low solid band following the flight */}
      {Array.from({ length: n }, (_, i) => {
        const a = start + ((i + 0.5) / n) * sweep;
        return (
          <mesh key={`b${i}`} position={[Math.cos(a) * (r + 0.8), rise * (i + 1) + 0.5, Math.sin(a) * (r + 0.8)]} rotation-y={-a} material={mats.light} castShadow>
            <boxGeometry args={[0.08, 1, (sweep / n) * (r + 0.8) + 0.05]} />
          </mesh>
        );
      })}
    </group>
  );
}

function DrumMesh({ d, mats, height, glazed }: { d: Drum; mats: Record<string, Material>; height: number; glazed?: boolean }) {
  const g = useMemo(() => ({
    floor: ringGeometry(d.r, d.core ?? 0, 0.3),
    wall: ringGeometry(d.r, d.r - 0.25, height - 0.3),
    core: d.core ? ringGeometry(d.core + 0.2, d.core, height - 0.3) : null,
  }), [d, height]);
  return (
    <group position={[d.x, 0, d.z]}>
      <mesh geometry={g.floor} material={mats.base} receiveShadow castShadow />
      <mesh geometry={g.wall} position-y={0.3} material={glazed ? mats.glass : mats.wall} castShadow receiveShadow />
      {g.core && <mesh geometry={g.core} position-y={0.3} material={mats.light} castShadow receiveShadow />}
    </group>
  );
}

/** Roof deck, glass rail and ring canopy on posts (sections and elevations, pp. 12–13). */
function Deck({ d, mats }: { d: Drum; mats: Record<string, Material> }) {
  const g = useMemo(() => ({
    slab: ringGeometry(d.r + 0.15, d.core ?? 0, DECK),
    rail: ringGeometry(d.r + 0.15, d.r + 0.1, RAIL),
    canopy: ringGeometry(d.r + 0.7, Math.max(1.8, (d.core ?? 0) + 0.4), 0.22),
    post: new CylinderGeometry(0.09, 0.09, CANOPY_Y - WALL_H - DECK, 8),
  }), [d]);
  const posts = 6;
  return (
    <group position={[d.x, WALL_H, d.z]}>
      <mesh geometry={g.slab} material={mats.wall} castShadow receiveShadow />
      <mesh geometry={g.rail} position-y={DECK} material={mats.rail} />
      <mesh geometry={g.canopy} position-y={CANOPY_Y - WALL_H} material={mats.roof} castShadow receiveShadow />
      {Array.from({ length: posts }, (_, i) => {
        const a = (i / posts) * Math.PI * 2 + 0.3;
        const rr = d.r - 1.2;
        return <mesh key={i} geometry={g.post} position={[Math.cos(a) * rr, DECK + (CANOPY_Y - WALL_H - DECK) / 2, Math.sin(a) * rr]} material={mats.light} castShadow />;
      })}
    </group>
  );
}

/** Rounded oblong "shell" for massing step 1 (p.10): spans the visitor's center footprint. */
function stadium(length: number, width: number, height: number) {
  const r = width / 2, h = length / 2 - r;
  const sh = new Shape();
  sh.moveTo(-h, -r); sh.lineTo(h, -r); sh.absarc(h, 0, r, -Math.PI / 2, Math.PI / 2, false);
  sh.lineTo(-h, r); sh.absarc(-h, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
  const g = new ExtrudeGeometry(sh, { depth: height, bevelEnabled: false, curveSegments: 32 });
  g.rotateX(-Math.PI / 2);
  return g;
}

/** Grows the current massing step up from the ground and sinks the others. */
function useStepAnimation(step: number, groups: React.RefObject<Group | null>[]) {
  const first = useRef(true);
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    groups.forEach((ref, i) => {
      const g = ref.current;
      if (!g) return;
      const on = i === step;
      gsap.killTweensOf(g.scale);
      if (first.current || reduced) { g.scale.y = on ? 1 : 0.001; g.visible = on; return; }
      g.visible = true;
      gsap.to(g.scale, { y: on ? 1 : 0.001, duration: on ? 1.1 : 0.7, delay: on ? 0.45 : 0, ease: on ? 'power3.out' : 'power2.in',
        onComplete: () => { g.visible = on; } });
    });
    first.current = false;
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function RioMassing({ clippingPlanes, feature = 2 }: ModelProps) {
  const mats = useClay(clippingPlanes);
  const { admin, lobby, exhibit } = VISITOR;
  const geo = useMemo(() => ({
    block: stadium(31, 16, WALL_H),
    adminCyl: new CylinderGeometry(admin.r, admin.r, WALL_H, 64),
    exhibitCyl: new CylinderGeometry(exhibit.r, exhibit.r, WALL_H, 64),
    smallCyl: new CylinderGeometry(2.4, 2.4, WALL_H + 0.8, 40),
    lobbyDeck: ringGeometry(lobby.r + 0.15, 0, DECK),
    middle: new CylinderGeometry(2.4, 2.4, MIDDLE_H, 40),
    middleRoof: new CylinderGeometry(2.8, 2.8, 0.18, 40),
    bathRoofs: BATH.map((b) => ringGeometry(b.r + 0.3, b.core ?? 0, 0.2)),
  }), [admin, exhibit, lobby]);
  const refs = [useRef<Group>(null), useRef<Group>(null), useRef<Group>(null)];
  useStepAnimation(Math.max(0, Math.min(2, feature)), refs);
  const centre = { x: (admin.x + exhibit.x) / 2, z: (admin.z + exhibit.z) / 2 - 1 };

  return (
    <group name="massing">
      {/* Step 1 — "Start with a basic geometric shape ... your starting mass or shell" */}
      <group ref={refs[0]} name="step-block">
        <mesh geometry={geo.block} position={[centre.x, 0, centre.z]} rotation-y={-0.25} material={mats.wall} castShadow receiveShadow />
      </group>
      {/* Step 2 — subtracted into elliptical / circular forms, with a small cylinder between */}
      <group ref={refs[1]} name="step-curves">
        <mesh geometry={geo.adminCyl} position={[admin.x, WALL_H / 2, admin.z]} material={mats.wall} castShadow receiveShadow />
        <mesh geometry={geo.exhibitCyl} position={[exhibit.x, WALL_H / 2, exhibit.z]} material={mats.wall} castShadow receiveShadow />
        <mesh geometry={geo.smallCyl} position={[lobby.x, (WALL_H + 0.8) / 2, lobby.z - 1]} material={mats.wall} castShadow receiveShadow />
      </group>
      {/* Step 3 — refined into the finished form (visitor's center, p.10–11) */}
      <group ref={refs[2]} name="step-final">
        <DrumMesh d={admin} mats={mats} height={WALL_H} />
        <DrumMesh d={lobby} mats={mats} height={WALL_H} />
        <DrumMesh d={exhibit} mats={mats} height={WALL_H} glazed />
        <Deck d={admin} mats={mats} />
        <Deck d={exhibit} mats={mats} />
        <mesh position={[lobby.x, WALL_H, lobby.z]} material={mats.wall} castShadow receiveShadow geometry={geo.lobbyDeck} />
        {/* the smaller middle volume between the two drums, standing above the roof deck */}
        <mesh geometry={geo.middle} position={[lobby.x, WALL_H + DECK + MIDDLE_H / 2, lobby.z]} material={mats.light} castShadow receiveShadow />
        <mesh geometry={geo.middleRoof} position={[lobby.x, WALL_H + DECK + MIDDLE_H, lobby.z]} material={mats.roof} castShadow receiveShadow />
        {/* trees rising from the planted cores through the roof deck and canopy openings */}
        <TallTree position={[admin.x, 0.3, admin.z]} trunk={8.6} crown={1.7} />
        <TallTree position={[exhibit.x, 0.3, exhibit.z]} trunk={8.4} crown={1.55} variant={1} />
        <CurvedStair d={exhibit} mats={mats} />
      </group>
      {/* Public bathroom */}
      {BATH.map((b, i) => (
        <group key={i}>
          <DrumMesh d={b} mats={mats} height={3.2} />
          <mesh position={[b.x, 3.2, b.z]} material={mats.roof} castShadow receiveShadow geometry={geo.bathRoofs[i]} />
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ site */

export function RioSite({ quality }: { quality: Quality }) {
  const trees = useMemo(() => {
    const rnd = seeded(7);
    const out: Array<[number, number, number]> = [];
    const blocked = [VISITOR.admin, VISITOR.lobby, VISITOR.exhibit, ...BATH];
    const n = quality === 'high' ? 70 : 34;
    while (out.length < n) {
      const x = 4 + rnd() * 214, z = 3 + rnd() * 39;
      if (blocked.some((d) => Math.hypot(d.x - x, d.z - z) < d.r + 3)) continue;
      if (x > 70 && x < 105 && z > 12 && z < 33) continue; // keep the plaza / fountain zone open
      out.push([x, z, 0.8 + rnd() * 0.6]);
    }
    return out;
  }, [quality]);
  const mats = useClay([]);
  return (
    <group name="site">
      <mesh rotation-x={-Math.PI / 2} position={[110, 0, 10]} material={mats.grass} receiveShadow>
        <planeGeometry args={[700, 500]} />
      </mesh>
      {/* 45 m × 221 m park */}
      <mesh rotation-x={-Math.PI / 2} position={[110.5, 0.01, 22.5]} material={mats.paving} receiveShadow>
        <planeGeometry args={[221, 45]} />
      </mesh>
      {/* visitor's center block north of F. Concepcion */}
      <mesh rotation-x={-Math.PI / 2} position={[24, 0.01, -20]} material={mats.paving} receiveShadow>
        <planeGeometry args={[34, 24]} />
      </mesh>
      {/* streets: F. Concepcion, Alcalde Jose, A. Mabini */}
      <mesh rotation-x={-Math.PI / 2} position={[110, 0.015, -4]} material={mats.road} receiveShadow><planeGeometry args={[240, 8]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[110, 0.015, 49]} material={mats.road} receiveShadow><planeGeometry args={[240, 8]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-5, 0.016, 5]} material={mats.road} receiveShadow><planeGeometry args={[10, 120]} /></mesh>
      {/* fountain plaza (site legend 5), as a low round basin */}
      <mesh position={[88, 0, 22]} material={mats.base} receiveShadow castShadow geometry={useMemo(() => ringGeometry(5, 4.6, 0.5), [])} />
      {trees.map(([x, z, s], i) => <Tree key={i} position={[x, 0, z]} scale={s} variant={i} />)}
      {/* trees in the planted cores */}
      {BATH.map((d, i) => <Tree key={`c${i}`} position={[d.x, 0, d.z]} scale={0.85} variant={i} />)}
      {Array.from({ length: 10 }, (_, i) => <Shrub key={i} position={[VISITOR.exhibit.x - 8 + i * 1.6, 0, VISITOR.exhibit.z + 8.6]} r={0.55} variant={i} />)}
    </group>
  );
}
