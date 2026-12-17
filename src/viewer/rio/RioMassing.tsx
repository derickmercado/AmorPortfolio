import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  BoxGeometry, BufferGeometry, CylinderGeometry, Euler, Float32BufferAttribute, ExtrudeGeometry, Matrix4, Quaternion, RingGeometry, Shape, TorusGeometry, Vector3,
  type Group, type InstancedMesh, type Material,
} from 'three';
import gsap from 'gsap';
import type { ModelProps } from '../types';
import { LushTree, ringGeometry, seeded, Shrub, TallTree, Tree, type Quality } from '../shared';
import { useClay } from '../clay';
import { useRioMaterials, useRioSiteMaterials, type RioPart } from './looks';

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
type Mats = Record<RioPart, Material>;

/** Curved external stair wrapping the exhibition drum up to the roof deck (roof deck plan p.11, elevations p.13). */
function CurvedStair({ d, mats }: { d: Drum; mats: Mats }) {
  const n = 22, rise = (WALL_H + DECK) / n, r = d.r + 1.05, start = -0.35, sweep = 1.9; // radians
  const step = useMemo(() => new BoxGeometry(1.5, rise, (sweep / n) * r + 0.05), [rise, r]);
  // one continuous helical band: outer edge of the flight, 1 m above the nosings
  const band = useMemo(() => {
    const segs = 64, rb = r + 0.8, pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, a = start + t * sweep, y = t * (WALL_H + DECK);
      const x = Math.cos(a) * rb, z = Math.sin(a) * rb;
      pos.push(x, Math.max(0, y - 0.1), z, x, y + 1.0, z);
      if (i < segs) { const j = i * 2; idx.push(j, j + 2, j + 1, j + 1, j + 2, j + 3); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [r]);
  return (
    <group position={[d.x, 0, d.z]}>
      {Array.from({ length: n }, (_, i) => {
        const a = start + ((i + 0.5) / n) * sweep;
        return (
          <mesh key={i} geometry={step} position={[Math.cos(a) * r, rise * (i + 0.5), Math.sin(a) * r]} rotation-y={-a} material={mats.stair} castShadow receiveShadow />
        );
      })}
      {/* curved solid balustrade rising with the flight (elevations p.13) */}
      <mesh geometry={band} material={mats.stair} castShadow receiveShadow />
    </group>
  );
}

/** Instanced vertical mullions around a glazed drum. */
function Mullions({ r, y0, h, spacing, mat }: { r: number; y0: number; h: number; spacing: number; mat: Material }) {
  const ref = useRef<InstancedMesh>(null);
  const n = Math.max(8, Math.round((Math.PI * 2 * r) / spacing));
  useLayoutEffect(() => {
    const m = new Matrix4(), q = new Quaternion(), e = new Euler();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      q.setFromEuler(e.set(0, -a, 0));
      m.compose(new Vector3(Math.cos(a) * r, y0 + h / 2, Math.sin(a) * r), q, new Vector3(1, 1, 1));
      ref.current!.setMatrixAt(i, m);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [n, r, y0, h]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} material={mat} castShadow>
      <boxGeometry args={[0.12, h, 0.08]} />
    </instancedMesh>
  );
}

/** Ground floor of a drum: floor slab, outer wall (timber, glass or clay), planted core. */
function DrumMesh({ d, mats, height, kind }: { d: Drum; mats: Mats; height: number; kind: 'timber' | 'glass' | 'bath' }) {
  const g = useMemo(() => ({
    floor: ringGeometry(d.r, d.core ?? 0, 0.3),
    wall: new CylinderGeometry(d.r, d.r, height - 0.3, 96, 1, true),
    inner: new CylinderGeometry(d.r - 0.25, d.r - 0.25, height - 0.3, 96, 1, true),
    band: ringGeometry(d.r + 0.02, d.r - 0.25, 0.14),
    core: d.core ? ringGeometry(d.core + 0.2, d.core, height - 0.3) : null,
    base: ringGeometry(d.r + 0.7, d.r, 0.7),
  }), [d, height]);
  const wallMat = kind === 'glass' ? mats.glass : kind === 'bath' ? mats.bathWall : mats.cladding;
  const h = height - 0.3;
  return (
    <group position={[d.x, 0, d.z]}>
      <mesh geometry={g.floor} material={mats.floor} receiveShadow castShadow />
      <mesh geometry={g.wall} position-y={0.3 + h / 2} material={wallMat} castShadow={kind !== 'glass'} receiveShadow />
      {kind !== 'glass' && <mesh geometry={g.inner} position-y={0.3 + h / 2} material={wallMat} castShadow receiveShadow />}
      {kind === 'glass' && (
        <>
          <Mullions r={d.r} y0={0.3} h={h} spacing={1.25} mat={mats.mullion} />
          <mesh geometry={g.band} position-y={0.3} material={mats.mullion} />
          <mesh geometry={g.band} position-y={0.3 + h - 0.14} material={mats.mullion} />
        </>
      )}
      {kind === 'bath' && <mesh geometry={g.base} material={mats.bathBase} castShadow receiveShadow />}
      {g.core && <mesh geometry={g.core} position-y={0.3} material={mats.planter} castShadow receiveShadow />}
    </group>
  );
}

/** Round café tables with four chairs, in a ring on a roof deck (p.11 roof deck plan, p.15 renders). */
function DeckFurniture({ d, mats }: { d: Drum; mats: Mats }) {
  const ring = d.r - 2.9;
  const n = Math.max(6, Math.floor((Math.PI * 2 * ring) / 2.7));
  const refs = { top: useRef<InstancedMesh>(null), leg: useRef<InstancedMesh>(null), seat: useRef<InstancedMesh>(null), back: useRef<InstancedMesh>(null) };
  useLayoutEffect(() => {
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2;
      const cx = Math.cos(a) * ring, cz = Math.sin(a) * ring;
      m.compose(new Vector3(cx, 0.74, cz), q.identity(), one); refs.top.current!.setMatrixAt(i, m);
      m.compose(new Vector3(cx, 0.37, cz), q.identity(), one); refs.leg.current!.setMatrixAt(i, m);
      for (let c = 0; c < 4; c++) {
        const b = a + (c * Math.PI) / 2 + Math.PI / 4;
        const sx = cx + Math.cos(b) * 0.75, sz = cz + Math.sin(b) * 0.75;
        q.setFromEuler(e.set(0, -b + Math.PI / 2, 0));
        m.compose(new Vector3(sx, 0.45, sz), q, one); refs.seat.current!.setMatrixAt(i * 4 + c, m);
        m.compose(new Vector3(sx + Math.cos(b) * 0.2, 0.75, sz + Math.sin(b) * 0.2), q, one); refs.back.current!.setMatrixAt(i * 4 + c, m);
      }
    }
    Object.values(refs).forEach((r) => { r.current!.instanceMatrix.needsUpdate = true; });
  }, [n, ring]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <group position={[d.x, WALL_H + DECK, d.z]}>
      <instancedMesh ref={refs.top} args={[undefined, undefined, n]} material={mats.tableTop} castShadow><cylinderGeometry args={[0.5, 0.5, 0.04, 24]} /></instancedMesh>
      <instancedMesh ref={refs.leg} args={[undefined, undefined, n]} material={mats.tableLeg}><cylinderGeometry args={[0.04, 0.12, 0.74, 8]} /></instancedMesh>
      <instancedMesh ref={refs.seat} args={[undefined, undefined, n * 4]} material={mats.chair} castShadow><boxGeometry args={[0.42, 0.06, 0.42]} /></instancedMesh>
      <instancedMesh ref={refs.back} args={[undefined, undefined, n * 4]} material={mats.chair} castShadow><boxGeometry args={[0.42, 0.55, 0.05]} /></instancedMesh>
    </group>
  );
}

/** Roof deck, dark deck band, glass rail, planter round the tree, ring canopy on posts (pp. 12–13, 15). */
function Deck({ d, mats, real }: { d: Drum; mats: Mats; real: boolean }) {
  const core = d.core ?? 0;
  const inner = Math.max(1.8, core + 0.4);
  const g = useMemo(() => ({
    slab: ringGeometry(d.r + 0.15, core, DECK),
    band: new CylinderGeometry(d.r + 0.16, d.r + 0.16, DECK + 0.02, 96, 1, true),
    top: new RingGeometry(core, d.r + 0.14, 96, 1),
    rail: new CylinderGeometry(d.r + 0.1, d.r + 0.1, RAIL, 96, 1, true),
    handrail: new TorusGeometry(d.r + 0.1, 0.035, 6, 96),
    planter: core ? ringGeometry(core + 0.6, core, 0.5) : null,
    canopy: ringGeometry(d.r + 0.7, inner, 0.22),
    soffit: new RingGeometry(inner, d.r + 0.7, 96, 1),
    post: new CylinderGeometry(0.09, 0.09, CANOPY_Y - WALL_H - DECK, 8),
  }), [d, core, inner]);
  const posts = 6;
  return (
    <group position={[d.x, WALL_H, d.z]}>
      <mesh geometry={g.slab} material={mats.deck} castShadow receiveShadow />
      <mesh geometry={g.band} position-y={DECK / 2} material={mats.fascia} />
      <mesh geometry={g.top} rotation-x={-Math.PI / 2} position-y={DECK + 0.005} material={mats.floor} receiveShadow />
      <mesh geometry={g.rail} position-y={DECK + RAIL / 2} material={mats.rail} />
      <mesh geometry={g.handrail} rotation-x={Math.PI / 2} position-y={DECK + RAIL} material={mats.handrail} />
      {g.planter && <mesh geometry={g.planter} position-y={DECK} material={mats.planter} castShadow receiveShadow />}
      <mesh geometry={g.canopy} position-y={CANOPY_Y - WALL_H} material={mats.canopy} castShadow receiveShadow />
      <mesh geometry={g.soffit} rotation-x={Math.PI / 2} position-y={CANOPY_Y - WALL_H - 0.005} material={mats.soffit} />
      {Array.from({ length: posts }, (_, i) => {
        const a = (i / posts) * Math.PI * 2 + 0.3;
        const rr = d.r - 1.2;
        return <mesh key={i} geometry={g.post} position={[Math.cos(a) * rr, DECK + (CANOPY_Y - WALL_H - DECK) / 2, Math.sin(a) * rr]} material={mats.post} castShadow />;
      })}
      {real && <DeckFurnitureAt d={d} mats={mats} />}
    </group>
  );
}
/** DeckFurniture is positioned in site coordinates; Deck's group is already at the drum. */
function DeckFurnitureAt({ d, mats }: { d: Drum; mats: Mats }) {
  return <group position={[-d.x, -WALL_H, -d.z]}><DeckFurniture d={d} mats={mats} /></group>;
}

/** "RIO VERDE CENTER" lettering on the timber drum, facing the street (renders pp. 5, 10). */
function Sign({ d, mat }: { d: Drum; mat: Material }) {
  const width = 6.2, facing = 0.55; // radians from +z toward +x
  const geo = useMemo(() => new CylinderGeometry(d.r + 0.03, d.r + 0.03, 0.75, 48, 1, true, facing - width / d.r / 2, width / d.r), [d]);
  return <mesh geometry={geo} position={[d.x, 2.7, d.z]} material={mat} />;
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

export function RioMassing({ clippingPlanes, feature = 2, finish = 'clay' }: ModelProps) {
  const clay = useClay(clippingPlanes);
  const { mats, real } = useRioMaterials(finish, clippingPlanes);
  const site = useRioSiteMaterials(real);
  const { admin, lobby, exhibit } = VISITOR;
  const geo = useMemo(() => ({
    block: stadium(31, 16, WALL_H),
    adminCyl: new CylinderGeometry(admin.r, admin.r, WALL_H, 64),
    exhibitCyl: new CylinderGeometry(exhibit.r, exhibit.r, WALL_H, 64),
    smallCyl: new CylinderGeometry(2.4, 2.4, WALL_H + 0.8, 40),
    lobbyDeck: ringGeometry(lobby.r + 0.15, 0, DECK),
    middle: new CylinderGeometry(2.4, 2.4, MIDDLE_H, 40, 1, true),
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
        <mesh geometry={geo.block} position={[centre.x, 0, centre.z]} rotation-y={-0.25} material={clay.wall} castShadow receiveShadow />
      </group>
      {/* Step 2 — subtracted into elliptical / circular forms, with a small cylinder between */}
      <group ref={refs[1]} name="step-curves">
        <mesh geometry={geo.adminCyl} position={[admin.x, WALL_H / 2, admin.z]} material={clay.wall} castShadow receiveShadow />
        <mesh geometry={geo.exhibitCyl} position={[exhibit.x, WALL_H / 2, exhibit.z]} material={clay.wall} castShadow receiveShadow />
        <mesh geometry={geo.smallCyl} position={[lobby.x, (WALL_H + 0.8) / 2, lobby.z - 1]} material={clay.wall} castShadow receiveShadow />
      </group>
      {/* Step 3 — refined into the finished form (visitor's center, p.10–11) */}
      <group ref={refs[2]} name="step-final">
        <DrumMesh d={admin} mats={mats} height={WALL_H} kind="timber" />
        <DrumMesh d={lobby} mats={mats} height={WALL_H} kind={real ? 'glass' : 'timber'} />
        <DrumMesh d={exhibit} mats={mats} height={WALL_H} kind="glass" />
        <Deck d={admin} mats={mats} real={real} />
        <Deck d={exhibit} mats={mats} real={real} />
        <mesh position={[lobby.x, WALL_H, lobby.z]} material={mats.deck} castShadow receiveShadow geometry={geo.lobbyDeck} />
        {/* the smaller middle volume between the two drums, standing above the roof deck */}
        <mesh geometry={geo.middle} position={[lobby.x, WALL_H + DECK + MIDDLE_H / 2, lobby.z]} material={mats.middle} castShadow receiveShadow />
        <mesh geometry={geo.middleRoof} position={[lobby.x, WALL_H + DECK + MIDDLE_H, lobby.z]} material={mats.canopy} castShadow receiveShadow />
        {/* trees rising from the planted cores through the roof deck and canopy openings */}
        <TallTree position={[admin.x, 0.3, admin.z]} trunk={8.6} crown={1.7} />
        <TallTree position={[exhibit.x, 0.3, exhibit.z]} trunk={8.4} crown={1.55} variant={1} />
        <CurvedStair d={exhibit} mats={mats} />
        {site && <Sign d={admin} mat={site.sign} />}
      </group>
      {/* Public bathroom: timber-slatted round blocks on stone planter bases (p.16 render) */}
      {BATH.map((b, i) => (
        <group key={i}>
          <DrumMesh d={b} mats={mats} height={3.2} kind="bath" />
          <mesh position={[b.x, 3.2, b.z]} material={mats.bathRoof} castShadow receiveShadow geometry={geo.bathRoofs[i]} />
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ site */

export function RioSite({ quality, finish = 'clay' }: { quality: Quality; finish?: string }) {
  const real = finish !== 'clay';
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
  const clay = useClay([]);
  const s = useRioSiteMaterials(real);
  const basin = useMemo(() => ringGeometry(5, 4.6, 0.5), []);
  const TreeKind = real ? LushTree : Tree;
  const lawnAroundVc = real && (
    // lawn round the visitor's center, with shrub rows (renders p.5, p.10)
    <mesh rotation-x={-Math.PI / 2} position={[24, 0.012, -20]} material={s!.grass} receiveShadow><circleGeometry args={[17, 64]} /></mesh>
  );
  return (
    <group name="site">
      <mesh rotation-x={-Math.PI / 2} position={[110, 0, 10]} material={real ? s!.grass : clay.grass} receiveShadow>
        <planeGeometry args={[700, 500]} />
      </mesh>
      {/* 45 m × 221 m park */}
      <mesh rotation-x={-Math.PI / 2} position={[110.5, 0.01, 22.5]} material={real ? s!.paving : clay.paving} receiveShadow>
        <planeGeometry args={[221, 45]} />
      </mesh>
      {/* visitor's center block north of F. Concepcion */}
      <mesh rotation-x={-Math.PI / 2} position={[24, 0.01, -20]} material={real ? s!.plaza : clay.paving} receiveShadow>
        <planeGeometry args={[34, 24]} />
      </mesh>
      {lawnAroundVc}
      {/* streets: F. Concepcion, Alcalde Jose, A. Mabini */}
      <mesh rotation-x={-Math.PI / 2} position={[110, 0.015, -4]} material={real ? s!.road : clay.road} receiveShadow><planeGeometry args={[240, 8]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[110, 0.015, 49]} material={real ? s!.road : clay.road} receiveShadow><planeGeometry args={[240, 8]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-5, 0.016, 5]} material={real ? s!.roadSide : clay.road} receiveShadow><planeGeometry args={[10, 120]} /></mesh>
      {real && (
        <group name="street-details">
          {/* painted walkway along the visitor's center frontage: pink, blue and teal bands (renders p.5, p.10) */}
          {([['pink', -8.35], ['blue', -8.95], ['teal', -9.55]] as const).map(([c, z]) => (
            <mesh key={c} rotation-x={-Math.PI / 2} position={[24, 0.02, z]} material={s![c]} receiveShadow><planeGeometry args={[40, 0.55]} /></mesh>
          ))}
          {/* kerbs */}
          {[-8.05, 0.05, 44.95, 53.05].map((z) => (
            <mesh key={z} position={[110, 0.08, z]} material={s!.kerb} receiveShadow castShadow><boxGeometry args={[240, 0.16, 0.25]} /></mesh>
          ))}
          {/* crosswalk on F. Concepcion in front of the visitor's center, with a yellow edge line */}
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={`cw${i}`} rotation-x={-Math.PI / 2} position={[5 + i * 0.9, 0.022, -4]} material={s!.white}><planeGeometry args={[0.5, 6.5]} /></mesh>
          ))}
          <mesh rotation-x={-Math.PI / 2} position={[110, 0.021, -0.5]} material={s!.yellow}><planeGeometry args={[240, 0.15]} /></mesh>
          {/* fountain water */}
          <mesh rotation-x={-Math.PI / 2} position={[88, 0.38, 22]} material={s!.water}><circleGeometry args={[4.6, 48]} /></mesh>
        </group>
      )}
      {/* fountain plaza (site legend 5), as a low round basin */}
      <mesh position={[88, 0, 22]} material={clay.base} receiveShadow castShadow geometry={basin} />
      {trees.map(([x, z, sc], i) => <TreeKind key={i} position={[x, 0, z]} scale={sc} variant={i} />)}
      {/* trees in the planted cores */}
      {BATH.map((d, i) => <TreeKind key={`c${i}`} position={[d.x, 0, d.z]} scale={0.85} variant={i} />)}
      {Array.from({ length: 10 }, (_, i) => <Shrub key={i} position={[VISITOR.exhibit.x - 8 + i * 1.6, 0, VISITOR.exhibit.z + 8.6]} r={0.55} variant={i} />)}
      {real && Array.from({ length: 14 }, (_, i) => {
        const a = 2.2 + i * 0.17; // shrub ring round the timber drum
        return <Shrub key={`a${i}`} position={[VISITOR.admin.x + Math.cos(a) * 8.1, 0, VISITOR.admin.z + Math.sin(a) * 8.1]} r={0.6} variant={i} />;
      })}
    </group>
  );
}
