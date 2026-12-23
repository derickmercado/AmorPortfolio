import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  BufferGeometry, Color, CylinderGeometry, Euler, IcosahedronGeometry, Matrix4, MeshStandardMaterial,
  PlaneGeometry, Quaternion, Vector3, type InstancedMesh,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import planting from './planting.json';
import { Ground, seeded, type Quality } from '../shared';
import { NEIGHBOURS } from './neighbours';
import type { SiteProps } from '../types';
import { asphalt, grass } from '../textures';
import { DRUMS, PLAZA_Y, ROADS, SIGHT_LINES, SPOTS } from './glbLayout';

/**
 * Setting round the SketchUp model: the export carries the building, its plot and the park,
 * but not the streets or the neighbourhood. Drawn here after the renders (pp. 5, 10) and site
 * development plan (p.9): the three streets with crosswalks, the painted walkway on the visitor's
 * center side of F. Concepcion, pale blocks for the neighbours, and the trees and bushes (the
 * model only has render-time placeholders for them, so they are drawn at the positions set in it).
 */
export function RioSite({ quality }: SiteProps) {
  const lawn = useMemo(() => grass([1700, 1700]), []);
  return (
    <group name="site">
      <Ground x={140} z={0} y={-0.03} color="#ece9df" map={lawn} />
      <Streets />
      <Neighbours />
      <Planting quality={quality} />
      <InteriorLight quality={quality} />
    </group>
  );
}

/* --------------------------------------------------------------- streets */

const LANE = '#f2f0ea', YELLOW = '#e3c834';
function Streets() {
  const m = useMemo(() => {
    const road = (rx: number, ry: number) => new MeshStandardMaterial({ map: asphalt([rx, ry]), color: '#d8d8da', roughness: 0.9 });
    return {
      long: road(1000, 2), side: road(3, 875),
      line: new MeshStandardMaterial({ color: LANE, roughness: 0.8 }),
      yellow: new MeshStandardMaterial({ color: YELLOW, roughness: 0.8 }),
      kerb: new MeshStandardMaterial({ color: '#d9d5cd', roughness: 0.9 }),
      walk: new MeshStandardMaterial({ color: '#c9c3b8', roughness: 0.95 }),
      pink: new MeshStandardMaterial({ color: '#d63d8c', roughness: 0.7 }),
      blue: new MeshStandardMaterial({ color: '#1f86cc', roughness: 0.7 }),
      teal: new MeshStandardMaterial({ color: '#38b9b6', roughness: 0.7 }),
    };
  }, []);
  const { concepcion: fc, alcalde: aj, mabini: am, x1 } = ROADS;
  // the streets run on into the haze, so none of them ends in sight
  const len = 4000, cx = 140;
  const y = 0.02;
  const flat = (w: number, d: number) => new PlaneGeometry(w, d).rotateX(-Math.PI / 2);
  const g = useMemo(() => ({ long: (w: number) => flat(len, w), cross: flat(0.5, 1), bar: flat(1, 0.12) }), [len]);

  /** Zebra crossing across a street running along x (`across` = 'z') or along z ('x'). */
  const zebra = (key: string, at: number, from: number, to: number, alongX: boolean, edges = false) => {
    const n = Math.floor((to - from) / 0.9);
    return (
      <group key={key}>
        {Array.from({ length: n }, (_, i) => {
          const t = from + 0.45 + i * 0.9;
          return <mesh key={i} geometry={g.cross} material={m.line}
            position={alongX ? [t, y + 0.004, at] : [at, y + 0.004, t]} scale={alongX ? [1, 1, 3.2] : [1, 1, 3.2]} rotation-y={alongX ? 0 : Math.PI / 2} />;
        })}
        {edges && [-1.9, 1.9].map((d) => (
          <mesh key={d} geometry={g.bar} material={m.yellow} position={alongX ? [(from + to) / 2, y + 0.005, at + d] : [at + d, y + 0.005, (from + to) / 2]}
            scale={[to - from, 1, 1.4]} rotation-y={alongX ? 0 : Math.PI / 2} />
        ))}
      </group>
    );
  };

  return (
    <group name="streets">
      {/* F. Concepcion (between the plot and the park) and Alcalde Jose (south of the park) */}
      {[fc, aj].map((r, i) => (
        <group key={i}>
          <mesh geometry={g.long(r.z1 - r.z0)} material={m.long} position={[cx, y, (r.z0 + r.z1) / 2]} receiveShadow />
          <mesh geometry={g.bar} material={m.line} position={[cx, y + 0.003, (r.z0 + r.z1) / 2]} scale={[len, 1, 1]} />
          {[r.z0, r.z1].map((z) => (
            <mesh key={z} position={[cx, 0.09, z]} material={m.kerb} receiveShadow castShadow><boxGeometry args={[len, 0.16, 0.25]} /></mesh>
          ))}
        </group>
      ))}
      {/* A. Mabini Street, west of the plot and the park */}
      <mesh geometry={flat(am.x1 - am.x0, 4000)} material={m.side} position={[(am.x0 + am.x1) / 2, y + 0.002, 8]} receiveShadow />
      <mesh geometry={g.bar} material={m.line} position={[(am.x0 + am.x1) / 2, y + 0.006, 8]} scale={[4000, 1, 1]} rotation-y={Math.PI / 2} />
      {/* sidewalk on the plot's street edge and on the far side of Alcalde Jose */}
      <mesh geometry={flat(len, 1.6)} material={m.walk} position={[cx, 0.05, aj.z1 + 0.8]} receiveShadow />

      {/* painted walkway on the visitor's center side of F. Concepcion: blue, teal and pink bands from the kerb in (renders pp. 5, 10, 15) */}
      {([['blue', 0.45], ['teal', 1.35], ['pink', 2.25]] as const).map(([c, d]) => (
        <mesh key={c} geometry={flat(x1 - 3, 0.9)} material={m[c]} position={[(3 + x1) / 2, PLAZA_Y + 0.012, fc.z0 - d]} receiveShadow />
      ))}

      {/* crosswalks: at the visitor's center (with the yellow edge lines of render p.5), at the park entrances along
          both streets (p.9), and across A. Mabini at each corner */}
      {zebra('vc', SPOTS.door.x - 1.4, fc.z0, fc.z1, false, true)}
      {[96, 168, 236].map((x) => zebra(`fc${x}`, x, fc.z0, fc.z1, false))}
      {[14, 52, 96, 168, 236, 300].map((x) => zebra(`aj${x}`, x, aj.z0, aj.z1, false))}
      {[fc.z0 - 3, aj.z1 + 3].map((z) => zebra(`am${z}`, z, am.x0, am.x1, true))}
    </group>
  );
}

/* ------------------------------------------------------------ neighbours */

/** Simple pale blocks where the site plan (p.9) and render p.5 show neighbouring buildings. */
function Neighbours() {
  const ref = useRef<InstancedMesh>(null);
  const blocks = NEIGHBOURS;
  const mat = useMemo(() => new MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }), []);
  useLayoutEffect(() => {
    const mtx = new Matrix4(), c = new Color();
    blocks.forEach(([x, z, w, d, h, s], i) => {
      ref.current!.setMatrixAt(i, mtx.makeScale(w, h, d).setPosition(x, h / 2, z));
      ref.current!.setColorAt(i, c.set('#f3f3f1').offsetHSL(0, 0, (s - 0.5) * 0.04));
    });
    ref.current!.instanceMatrix.needsUpdate = true;
    if (ref.current!.instanceColor) ref.current!.instanceColor.needsUpdate = true;
  }, [blocks]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, blocks.length]} material={mat} castShadow receiveShadow>
      <boxGeometry />
    </instancedMesh>
  );
}

/* -------------------------------------------------------------- planting */

/** Distance from point (x, z) to the segment a-b, in plan. */
function toSegment(x: number, z: number, a: number[], b: number[]) {
  const dx = b[0] - a[0], dz = b[2] - a[2];
  const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (a[0] + t * dx), z - (a[2] + t * dz));
}
const underSkylight = (x: number, z: number) => [DRUMS.admin, DRUMS.exhibit].some((d) => Math.hypot(x - d.x, z - d.z) < 2.6);
const nearBuilding = (x: number, z: number, pad: number) => Object.values(DRUMS).some((d) => Math.hypot(x - d.x, z - d.z) < d.r + pad);

/** A crown clump: an icosphere pushed in and out by smooth noise, so crowns read as foliage, not balls. */
function clump(seed: number, detail = 2) {
  const base = new IcosahedronGeometry(1, detail);
  base.deleteAttribute('uv'); base.deleteAttribute('normal');
  const g = mergeVertices(base);
  const p = g.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = 0.18 * Math.sin(v.x * 3.1 + seed) * Math.cos(v.y * 2.7 + seed * 1.7) + 0.12 * Math.sin(v.z * 5.3 + seed * 0.6)
      + 0.07 * Math.sin((v.x + v.y + v.z) * 9 + seed);
    v.multiplyScalar(1 + n);
    v.y *= 0.82;
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * Foliage that sits on the soil: a clump whose underside is cut flat and moved to y = 0, so a bush
 * or hedge set at the ground's height touches it all round instead of resting on a rounded tip.
 */
function groundedClump(seed: number) {
  const g = clump(seed, 1);
  const p = g.attributes.position;
  let top = -Infinity;
  for (let i = 0; i < p.count; i++) { const y = Math.max(p.getY(i), -0.55); p.setY(i, y + 0.55); top = Math.max(top, y + 0.55); }
  g.scale(1, 1 / top, 1);     // 0 at the soil, 1 at the top
  g.computeVertexNormals();
  return g;
}

interface TreeSpec { x: number; y: number; z: number; s: number; a: number; h: number }
const GREENS = ['#4d7232', '#5b8238', '#678f40', '#466b30', '#72974a', '#55783a'];

function Planting({ quality }: { quality: Quality }) {
  const { trees, bushes } = useMemo(() => {
    const rnd = seeded(11);
    const clear = (x: number, z: number) => !SIGHT_LINES.some((l) => toSegment(x, z, l.from, l.to) < l.width / 2);
    const trees: TreeSpec[] = (planting.trees as number[][])
      // off the building, except the trees set in the planters under the two skylights (renders pp. 5, 15)
      .filter(([x, , z]) => (!nearBuilding(x, z, 3.5) || underSkylight(x, z)) && clear(x, z))
      .filter(([x, , z], i) => quality === 'high' || i % 2 === 0 || underSkylight(x, z))
      .map(([x, y, z]) => ({ x, y, z, s: 0.85 + rnd() * 0.45, a: rnd() * Math.PI * 2, h: 3 + rnd() * 1.6 }));
    // bushes that the placeholders put against (or through) the glass and timber drums are moved out to clear them
    const bushes = (planting.bushes as number[][])
      .filter((_, i) => i % (quality === 'high' ? 1 : 3) === 0)
      .map(([x, y, z, ...rest]) => {
        for (const d of Object.values(DRUMS)) {
          const dist = Math.hypot(x - d.x, z - d.z);
          if (dist < d.r + 0.75) {
            if (dist < d.r - 0.2) return null;   // inside the building: drop
            const k = (d.r + 0.8) / Math.max(dist, 0.01);
            const at = { x: d.x + (x - d.x) * k, y, z: d.z + (z - d.z) * k, s: 0.35 + rnd() * 0.25 };
            // not onto the path to the entrance
            return at.z < -13 && toSegment(at.x, at.z, [SPOTS.door.x, 0, SPOTS.door.z], [26.6, 0, -13]) < 1.6 ? null : at;
          }
        }
        // a 4th value is the room to the nearest wall: foliage spreads 1.35 x scale, kept inside it
        const s = 0.35 + rnd() * 0.3, room = rest[0];
        return { x, y, z, s: room ? Math.min(s, room / 1.4) : s };
      })
      .filter((b): b is { x: number; y: number; z: number; s: number } => !!b);
    return { trees, bushes };
  }, [quality]);
  // hedge modules: [centre x, ground y, centre z, length, depth, height, angle in degrees]
  const hedges = (planting.hedges ?? []) as number[][];
  // planters whose fill is missing from the model: soil under the plants set in them
  const beds = (planting.beds ?? []) as number[][];
  return (
    <>
      <InstancedTrees trees={trees} bushes={bushes} hedges={hedges} />
      <PlanterFill beds={beds} />
    </>
  );
}

/** Planted soil filling a planter to the height the plants stand at: discs that merge along a bed. */
function PlanterFill({ beds }: { beds: number[][] }) {
  const ref = useRef<InstancedMesh>(null);
  const mat = useMemo(() => new MeshStandardMaterial({ map: grass([0.6, 0.6]), color: '#8f9a6c', roughness: 1 }), []);
  const geo = useMemo(() => new CylinderGeometry(1, 1, 0.12, 24).translate(0, -0.06, 0), []);
  useLayoutEffect(() => {
    const m = new Matrix4();
    beds.forEach(([x, y, z, r], i) => ref.current!.setMatrixAt(i, m.makeScale(r, 1, r).setPosition(x, y, z)));
    ref.current!.count = beds.length;
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [beds]);
  return <instancedMesh ref={ref} args={[geo, mat, Math.max(1, beds.length)]} receiveShadow />;
}

const CLUMPS = 7;
function InstancedTrees({ trees, bushes, hedges }: { trees: TreeSpec[]; bushes: Array<{ x: number; y: number; z: number; s: number }>; hedges: number[][] }) {
  const trunk = useRef<InstancedMesh>(null), branch = useRef<InstancedMesh>(null);
  const crowns = [useRef<InstancedMesh>(null), useRef<InstancedMesh>(null), useRef<InstancedMesh>(null)];
  const bush = useRef<InstancedMesh>(null), hedge = useRef<InstancedMesh>(null);
  const geo = useMemo(() => ({
    clumps: [clump(1.3), clump(4.1), clump(7.7)],
    trunk: new CylinderGeometry(0.09, 0.2, 1, 7).translate(0, 0.5, 0),
    branch: new CylinderGeometry(0.04, 0.08, 1, 5).translate(0, 0.5, 0),
    bush: groundedClump(2.2),
    hedge: groundedClump(5.1),
  }), []);
  const mats = useMemo(() => ({
    bark: new MeshStandardMaterial({ color: '#5a4a3c', roughness: 1 }),
    leaf: new MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 }),
  }), []);
  // per tree: a spread of clumps round an upper dome, a trunk, and two or three branches into the crown
  const layout = useMemo(() => {
    const r = seeded(23);
    const perTree = trees.map((t) => Array.from({ length: CLUMPS }, (_, k) => {
      const ang = t.a + (k / CLUMPS) * Math.PI * 2 + r() * 0.5;
      const rad = k === 0 ? 0 : 0.9 + r() * 0.9;
      return { dx: Math.cos(ang) * rad, dy: t.h + (k === 0 ? 1.3 : r() * 1.2), dz: Math.sin(ang) * rad, r: (k === 0 ? 1.45 : 0.95 + r() * 0.5), v: Math.floor(r() * 3), c: Math.floor(r() * GREENS.length) };
    }));
    return perTree;
  }, [trees]);
  useLayoutEffect(() => {
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), v = new Vector3(), sc = new Vector3(), c = new Color();
    const counts = [0, 0, 0];
    trees.forEach((t, i) => {
      m.compose(v.set(t.x, t.y, t.z), q.identity(), sc.set(t.s, (t.h + 0.6) * t.s, t.s)); trunk.current!.setMatrixAt(i, m);
      for (let b = 0; b < 3; b++) {
        const ang = t.a + b * 2.1;
        q.setFromEuler(e.set(Math.cos(ang) * 0.75, 0, Math.sin(ang) * 0.75));
        m.compose(v.set(t.x, t.y + t.h * 0.7 * t.s, t.z), q, sc.set(t.s, 1.5 * t.s, t.s)); branch.current!.setMatrixAt(i * 3 + b, m);
      }
      layout[i].forEach((k) => {
        const ref = crowns[k.v].current!, n = counts[k.v]++;
        q.setFromEuler(e.set(0, t.a + n, 0));
        m.compose(v.set(t.x + k.dx * t.s, t.y + k.dy * t.s, t.z + k.dz * t.s), q, sc.setScalar(k.r * t.s));
        ref.setMatrixAt(n, m);
        ref.setColorAt(n, c.set(GREENS[k.c]).offsetHSL(0, 0, (i % 5) * 0.008 - 0.016));
      });
    });
    crowns.forEach((r, k) => { r.current!.count = counts[k]; });
    bushes.forEach((b, i) => {
      // base on the soil (2 cm into it), as tall as the old rounded bush reached above it
      m.compose(v.set(b.x, b.y - 0.02, b.z), q.setFromEuler(e.set(0, i, 0)), sc.set(b.s * 1.35, b.s * 1.35, b.s * 1.35)); bush.current!.setMatrixAt(i, m);
      bush.current!.setColorAt(i, c.set(GREENS[(i * 7) % GREENS.length]));
    });
    // hedges fill their module's footprint and height, from the soil up
    hedges.forEach(([x, y, z, len, dep, h, deg], i) => {
      m.compose(v.set(x, y - 0.02, z), q.setFromEuler(e.set(0, (deg * Math.PI) / 180, 0)), sc.set(len / 2, h + 0.02, dep / 2)); hedge.current!.setMatrixAt(i, m);
      hedge.current!.setColorAt(i, c.set(GREENS[(i * 3) % GREENS.length]));
    });
    hedge.current!.count = hedges.length; bush.current!.count = bushes.length;
    [trunk, branch, bush, hedge, ...crowns].forEach((r) => {
      r.current!.instanceMatrix.needsUpdate = true;
      if (r.current!.instanceColor) r.current!.instanceColor.needsUpdate = true;
    });
  }, [trees, bushes, hedges, layout]); // eslint-disable-line react-hooks/exhaustive-deps
  const max = trees.length * CLUMPS;
  return (
    <group name="planting">
      <instancedMesh ref={trunk} args={[geo.trunk, mats.bark, Math.max(1, trees.length)]} castShadow />
      <instancedMesh ref={branch} args={[geo.branch, mats.bark, Math.max(1, trees.length * 3)]} castShadow />
      {crowns.map((r, k) => <instancedMesh key={k} ref={r} args={[geo.clumps[k], mats.leaf, Math.max(1, max)]} castShadow receiveShadow />)}
      <instancedMesh ref={bush} args={[geo.bush as BufferGeometry, mats.leaf, Math.max(1, bushes.length)]} castShadow receiveShadow />
      <instancedMesh ref={hedge} args={[geo.hedge as BufferGeometry, mats.leaf, Math.max(1, hedges.length)]} castShadow receiveShadow />
    </group>
  );
}

/* ------------------------------------------------------- interior light */

/**
 * Soft, warm light inside the drums, like the interior renders (p.14): the rooms read as lit
 * through the glass instead of dark. No shadows, so it costs little.
 */
function InteriorLight({ quality }: { quality: Quality }) {
  const { lobby, exhibit } = DRUMS;
  // The administrative court has its own skylight and needs none. One light at the centre of each space, its range (r) short of the glass: the drum walls and the deck's
  // glass rail sit about 7.9 m out, and a light reaching them showed as a bright spot on the glass.
  const lights: Array<[number, number, number, number, number]> = [
    [exhibit.x, 2.8, exhibit.z, 20, 6.5], [lobby.x, 2.8, lobby.z, 12, 4.6],
  ];
  return (
    <group name="interior-light">
      {lights.slice(0, quality === 'high' ? 2 : 1).map(([x, y, z, i, r], k) => (
        <pointLight key={k} position={[x, y, z]} intensity={i} distance={r} decay={2} color="#ffe6cc" />
      ))}
    </group>
  );
}
