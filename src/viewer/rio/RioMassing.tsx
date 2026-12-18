import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Color, CylinderGeometry, Euler, ExtrudeGeometry, Matrix4, MeshStandardMaterial, Quaternion, Shape, Vector3, type Group, type InstancedMesh, type Material } from 'three';
import planting from './planting.json';
import gsap from 'gsap';
import type { ModelProps } from '../types';
import { LushTree, ringGeometry, seeded, Shrub, Tree, type Quality } from '../shared';
import { useClay } from '../clay';
import { useRioMaterials, useRioSiteMaterials, type RioPart } from './looks';
import { BATH, ENTRANCE, STAIR, VISITOR, WALL_H, type Drum } from './layout';
import { VisitorCenter } from './VisitorCenter';

/**
 * Rio Verde's Center, simplified model. The 45 m × 221 m site and 9945 sqm are printed
 * in the PDF (pp. 6, 9). The visitor's center is traced from her floor plans (p.11, see
 * layout.ts and VisitorCenter.tsx); the public bathroom (two round blocks around planted
 * cores, p.17) is placed and sized by proportion from the site development plan.
 */

export { VISITOR, BATH } from './layout';
type Mats = Record<RioPart, Material>;

/** Public bathroom block: timber-slatted round wall on a stone planter base round a planted core (p.16 render). */
function BathDrum({ d, mats, height }: { d: Drum; mats: Mats; height: number }) {
  const g = useMemo(() => ({
    floor: ringGeometry(d.r, d.core ?? 0, 0.3),
    wall: ringGeometry(d.r, d.r - 0.3, height - 0.3),
    base: ringGeometry(d.r + 0.7, d.r, 0.7),
    core: d.core ? ringGeometry(d.core + 0.2, d.core, height - 0.3) : null,
  }), [d, height]);
  return (
    <group position={[d.x, 0, d.z]}>
      <mesh geometry={g.floor} material={mats.floor} receiveShadow castShadow />
      <mesh geometry={g.wall} position-y={0.3} material={mats.bathWall} castShadow receiveShadow />
      <mesh geometry={g.base} material={mats.bathBase} castShadow receiveShadow />
      {g.core && <mesh geometry={g.core} position-y={0.3} material={mats.planter} castShadow receiveShadow />}
    </group>
  );
}

/** "RIO VERDE CENTER" lettering on the timber drum, facing the street (renders pp. 5, 10). */
function Sign({ d, mat }: { d: Drum; mat: Material }) {
  const width = 6.2, facing = Math.PI / 2 - 1.25; // faces the street, toward the entrance court (cylinder angles run from +z toward +x)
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
    block: stadium(Math.hypot(exhibit.x - admin.x, exhibit.z - admin.z) + admin.r + exhibit.r, 2 * admin.r + 1, WALL_H),
    adminCyl: new CylinderGeometry(admin.r, admin.r, WALL_H, 64),
    exhibitCyl: new CylinderGeometry(exhibit.r, exhibit.r, WALL_H, 64),
    smallCyl: new CylinderGeometry(2.4, 2.4, WALL_H + 0.8, 40),
    bathRoofs: BATH.map((b) => ringGeometry(b.r + 0.3, b.core ?? 0, 0.2)),
  }), [admin, exhibit, lobby]);
  const refs = [useRef<Group>(null), useRef<Group>(null), useRef<Group>(null)];
  useStepAnimation(Math.max(0, Math.min(2, feature)), refs);
  const centre = { x: (admin.x + exhibit.x) / 2, z: (admin.z + exhibit.z) / 2 };
  const axis = Math.atan2(exhibit.z - admin.z, exhibit.x - admin.x);

  return (
    <group name="massing">
      {/* Step 1 — "Start with a basic geometric shape ... your starting mass or shell" */}
      <group ref={refs[0]} name="step-block">
        <mesh geometry={geo.block} position={[centre.x, 0, centre.z]} rotation-y={-axis} material={clay.wall} castShadow receiveShadow />
      </group>
      {/* Step 2 — subtracted into elliptical / circular forms, with a small cylinder between */}
      <group ref={refs[1]} name="step-curves">
        <mesh geometry={geo.adminCyl} position={[admin.x, WALL_H / 2, admin.z]} material={clay.wall} castShadow receiveShadow />
        <mesh geometry={geo.exhibitCyl} position={[exhibit.x, WALL_H / 2, exhibit.z]} material={clay.wall} castShadow receiveShadow />
        <mesh geometry={geo.smallCyl} position={[lobby.x, (WALL_H + 0.8) / 2, lobby.z]} material={clay.wall} castShadow receiveShadow />
      </group>
      {/* Step 3 — refined into the finished form (visitor's center, p.10–11) */}
      <group ref={refs[2]} name="step-final">
        <VisitorCenter mats={mats} real={real} sign={site?.sign} />
        {site && <Sign d={admin} mat={site.sign} />}
      </group>
      {/* Public bathroom: timber-slatted round blocks on stone planter bases (p.16 render) */}
      {BATH.map((b, i) => (
        <group key={i}>
          <BathDrum d={b} mats={mats} height={3.2} />
          <mesh position={[b.x, 3.2, b.z]} material={mats.bathRoof} castShadow receiveShadow geometry={geo.bathRoofs[i]} />
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ site */

export function RioSite({ quality, finish = 'clay', glb = false }: { quality: Quality; finish?: string; glb?: boolean }) {
  if (glb) return <RioGlbSite quality={quality} />;
  return <RioProceduralSite quality={quality} finish={finish} />;
}

function RioProceduralSite({ quality, finish }: { quality: Quality; finish: string }) {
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
  const ex = VISITOR.exhibit, sr = STAIR.ri + STAIR.width / 2 + 1;
  const stairFoot = { x: ex.x + Math.cos(STAIR.bottom + 0.15) * sr, z: ex.z + Math.sin(STAIR.bottom + 0.15) * sr };
  const lawnAroundVc = real && (
    // lawn round the visitor's center, with shrub rows (renders p.5, p.10)
    <mesh rotation-x={-Math.PI / 2} position={[27, 0.012, -22]} material={s!.grass} receiveShadow><circleGeometry args={[19, 64]} /></mesh>
  );
  // paved path from the walkway to the glazed entrance (renders p.5, p.10)
  const door = ENTRANCE.point;
  const pathLen = Math.abs(-9.9 - door.z) + 1.2;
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
      <mesh rotation-x={-Math.PI / 2} position={[27, 0.01, -22]} material={real ? s!.plaza : clay.paving} receiveShadow>
        <planeGeometry args={[38, 26]} />
      </mesh>
      {lawnAroundVc}
      <mesh rotation-x={-Math.PI / 2} position={[door.x - ENTRANCE.out.x * 0.6, 0.022, (door.z - 9.9) / 2]} material={real ? s!.plaza : clay.paving} receiveShadow>
        <planeGeometry args={[2.6, pathLen]} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[door.x + 0.4, 0.024, door.z + 1.6]} material={real ? s!.plaza : clay.paving} receiveShadow>
        <circleGeometry args={[2.6, 40]} />
      </mesh>
      {/* streets: F. Concepcion, Alcalde Jose, A. Mabini */}
      <mesh rotation-x={-Math.PI / 2} position={[110, 0.015, -4]} material={real ? s!.road : clay.road} receiveShadow><planeGeometry args={[240, 8]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[110, 0.015, 49]} material={real ? s!.road : clay.road} receiveShadow><planeGeometry args={[240, 8]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[-5, 0.016, 5]} material={real ? s!.roadSide : clay.road} receiveShadow><planeGeometry args={[10, 120]} /></mesh>
      {real && (
        <group name="street-details">
          {/* painted walkway along the visitor's center frontage: pink, blue and teal bands (renders p.5, p.10) */}
          {([['pink', -8.35], ['blue', -8.95], ['teal', -9.55]] as const).map(([c, z]) => (
            <mesh key={c} rotation-x={-Math.PI / 2} position={[27, 0.02, z]} material={s![c]} receiveShadow><planeGeometry args={[46, 0.55]} /></mesh>
          ))}
          {/* kerbs */}
          {[-8.05, 0.05, 44.95, 53.05].map((z) => (
            <mesh key={z} position={[110, 0.08, z]} material={s!.kerb} receiveShadow castShadow><boxGeometry args={[240, 0.16, 0.25]} /></mesh>
          ))}
          {/* crosswalk on F. Concepcion in front of the visitor's center, with a yellow edge line */}
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={`cw${i}`} rotation-x={-Math.PI / 2} position={[door.x - 3.6 + i * 0.9, 0.022, -4]} material={s!.white}><planeGeometry args={[0.5, 6.5]} /></mesh>
          ))}
          <mesh rotation-x={-Math.PI / 2} position={[110, 0.021, -0.5]} material={s!.yellow}><planeGeometry args={[240, 0.15]} /></mesh>
          {/* street lamps along the walkway (renders pp. 5, 15) */}
          {[8, 17, 33, 45].map((x) => (
            <group key={`lamp${x}`} position={[x, 0, -10.2]}>
              <mesh position-y={2.6} material={s!.lamp} castShadow><cylinderGeometry args={[0.06, 0.09, 5.2, 8]} /></mesh>
              <mesh position={[0.45, 5.15, 0]} material={s!.lamp}><boxGeometry args={[1.0, 0.08, 0.22]} /></mesh>
              <mesh position={[0.8, 5.1, 0]} material={s!.white}><boxGeometry args={[0.36, 0.03, 0.18]} /></mesh>
            </group>
          ))}
          {/* fountain water */}
          <mesh rotation-x={-Math.PI / 2} position={[88, 0.38, 22]} material={s!.water}><circleGeometry args={[4.6, 48]} /></mesh>
        </group>
      )}
      {/* fountain plaza (site legend 5), as a low round basin */}
      <mesh position={[88, 0, 22]} material={clay.base} receiveShadow castShadow geometry={basin} />
      {trees.map(([x, z, sc], i) => <TreeKind key={i} position={[x, 0, z]} scale={sc} variant={i} />)}
      {/* trees in the planted cores */}
      {BATH.map((d, i) => <TreeKind key={`c${i}`} position={[d.x, 0, d.z]} scale={0.85} variant={i} />)}
      {/* shrub rows along the frontage, leaving the entrance path and the stair foot clear */}
      {Array.from({ length: 22 }, (_, i) => 8 + i * 1.6).filter((x) => Math.abs(x - ENTRANCE.point.x) > 2.4 && Math.abs(x - stairFoot.x) > 2.2).map((x, i) => (
        <Shrub key={i} position={[x, 0, -10.7]} r={0.55} variant={i} />
      ))}
      {real && Array.from({ length: 14 }, (_, i) => {
        const a = 2.2 + i * 0.17; // shrub ring round the timber drum
        return <Shrub key={`a${i}`} position={[VISITOR.admin.x + Math.cos(a) * (VISITOR.admin.r + 0.9), 0, VISITOR.admin.z + Math.sin(a) * (VISITOR.admin.r + 0.9)]} r={0.6} variant={i} />;
      })}
    </group>
  );
}

/* ------------------------------------------------- with her own model */

/**
 * Ground and planting under her SketchUp model. Her model carries the roads, walks and
 * park surfaces; its trees and bushes were Enscape placeholders (no real geometry), so
 * trees and bushes are drawn here at the positions she placed them (planting.json).
 */
export function RioGlbSite({ quality }: { quality: Quality }) {
  const s = useRioSiteMaterials(true)!;
  const plant = useMemo(() => {
    const step = quality === 'high' ? 1 : 2;
    const rnd = seeded(11);
    const trees = (planting.trees as number[][]).filter((_, i) => i % step === 0).map(([x, y, z]) => ({ x, y, z, s: 0.95 + rnd() * 0.5, r: rnd() * 6 }));
    const bushes = (planting.bushes as number[][]).filter((_, i) => i % (step * 2 - 1) === 0).map(([x, y, z]) => ({ x, y, z, s: 0.35 + rnd() * 0.3 }));
    return { trees, bushes };
  }, [quality]);
  return (
    <group name="site">
      <mesh rotation-x={-Math.PI / 2} position={[150, -0.6, 0]} material={s.grass} receiveShadow>
        <planeGeometry args={[900, 600]} />
      </mesh>
      <InstancedPlanting trees={plant.trees} bushes={plant.bushes} />
    </group>
  );
}

const CROWN: Array<[number, number, number, number]> = [[0, 4.2, 0, 1.6], [0.9, 3.6, 0.5, 1.2], [-0.8, 3.8, -0.4, 1.25], [0.2, 5.0, -0.3, 1.1], [-0.3, 3.4, 0.9, 1.0]];

function InstancedPlanting({ trees, bushes }: { trees: Array<{ x: number; y: number; z: number; s: number; r: number }>; bushes: Array<{ x: number; y: number; z: number; s: number }> }) {
  const trunk = useRef<InstancedMesh>(null), crown = useRef<InstancedMesh>(null), bush = useRef<InstancedMesh>(null);
  const mats = useMemo(() => ({
    bark: new MeshStandardMaterial({ color: '#5e4a3a', roughness: 1 }),
    leaf: new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }),
  }), []);
  useLayoutEffect(() => {
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), sc = new Vector3(), c = new Color();
    const greens = ['#4f7a35', '#5f8a3c', '#6e9846', '#46703a', '#5a8040'];
    trees.forEach((t, i) => {
      m.compose(v.set(t.x, t.y + 1.6 * t.s, t.z), q.identity(), sc.set(t.s, t.s, t.s)); trunk.current!.setMatrixAt(i, m);
      CROWN.forEach(([dx, dy, dz, r], k) => {
        const a = t.r, cx = dx * Math.cos(a) - dz * Math.sin(a), cz = dx * Math.sin(a) + dz * Math.cos(a);
        m.compose(v.set(t.x + cx * t.s, t.y + dy * t.s, t.z + cz * t.s), q.setFromEuler(e.set(0, a + k, 0)), sc.setScalar(r * t.s));
        crown.current!.setMatrixAt(i * CROWN.length + k, m);
        crown.current!.setColorAt(i * CROWN.length + k, c.set(greens[(i + k) % greens.length]));
      });
    });
    bushes.forEach((b, i) => {
      m.compose(v.set(b.x, b.y + b.s * 0.55, b.z), q.identity(), sc.set(b.s * 1.3, b.s, b.s * 1.3)); bush.current!.setMatrixAt(i, m);
      bush.current!.setColorAt(i, c.set(greens[(i * 7) % greens.length]));
    });
    [trunk, crown, bush].forEach((r) => { r.current!.instanceMatrix.needsUpdate = true; if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true; });
  }, [trees, bushes]);
  return (
    <>
      <instancedMesh ref={trunk} args={[undefined, undefined, trees.length]} material={mats.bark} castShadow><cylinderGeometry args={[0.1, 0.2, 3.2, 7]} /></instancedMesh>
      <instancedMesh ref={crown} args={[undefined, undefined, trees.length * CROWN.length]} material={mats.leaf} castShadow receiveShadow><icosahedronGeometry args={[1, 2]} /></instancedMesh>
      <instancedMesh ref={bush} args={[undefined, undefined, Math.max(1, bushes.length)]} material={mats.leaf} castShadow receiveShadow><icosahedronGeometry args={[1, 1]} /></instancedMesh>
    </>
  );
}
