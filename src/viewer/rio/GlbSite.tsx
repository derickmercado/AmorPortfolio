import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  BackSide, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Euler, IcosahedronGeometry, Matrix4, MeshStandardMaterial,
  PlaneGeometry, Quaternion, Shape, ShapeGeometry, Vector3, type InstancedMesh,
} from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import planting from './planting.json';
import { seeded, SKY_COLOR, type Quality } from '../shared';
import { asphalt, grass } from '../textures';
import { DRUMS, PLAZA_Y, ROADS, ROOF_TOP, SIGHT_LINES, SPOTS } from './glbLayout';

/**
 * Setting round her own SketchUp model: her export carries the building, its plot and the park,
 * but not the streets or the neighbourhood. Drawn here after her renders (pp. 5, 10) and site
 * development plan (p.9): the three streets with crosswalks, the painted walkway on the visitor's
 * center side of F. Concepcion, pale blocks for the neighbours, and her trees and bushes (her
 * model only has render-time placeholders for them, so they are drawn at the positions she set).
 */
export function GlbSite({ quality }: { quality: Quality }) {
  return (
    <group name="site">
      <FadedGround />
      <Streets />
      <Neighbours />
      <Planting quality={quality} />
      <InteriorLight quality={quality} />
      <RoofInfill />
    </group>
  );
}

/* ---------------------------------------------------------------- ground */

/** Grass that fades into the sky colour at the edges, so the site does not end at a hard line. */
function FadedGround() {
  const mat = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    const g = c.getContext('2d')!;
    const grd = g.createRadialGradient(128, 128, 60, 128, 128, 128);
    grd.addColorStop(0, '#fff'); grd.addColorStop(0.55, '#fff'); grd.addColorStop(1, '#000');
    g.fillStyle = grd; g.fillRect(0, 0, 256, 256);
    const alpha = new CanvasTexture(c);
    return new MeshStandardMaterial({ map: grass([120, 90]), alphaMap: alpha, transparent: true, depthWrite: true, roughness: 0.95 });
  }, []);
  const base = useMemo(() => new MeshStandardMaterial({ color: SKY_COLOR, roughness: 1 }), []);
  return (
    <>
      {/* a sky-coloured floor far below, so the faded edge never shows the void */}
      <mesh rotation-x={-Math.PI / 2} position={[140, -0.5, 0]} material={base}><planeGeometry args={[3000, 3000]} /></mesh>
      <mesh rotation-x={-Math.PI / 2} position={[140, -0.03, 0]} scale={[1.5, 1, 1]} material={mat} receiveShadow>
        <planeGeometry args={[620, 620]} />
      </mesh>
    </>
  );
}

/* --------------------------------------------------------------- streets */

const LANE = '#f2f0ea', YELLOW = '#e3c834';
function Streets() {
  const m = useMemo(() => {
    const road = (rx: number, ry: number) => new MeshStandardMaterial({ map: asphalt([rx, ry]), color: '#8d8d8f', roughness: 0.9 });
    return {
      long: road(101, 2), side: road(3, 35),
      line: new MeshStandardMaterial({ color: LANE, roughness: 0.8 }),
      yellow: new MeshStandardMaterial({ color: YELLOW, roughness: 0.8 }),
      kerb: new MeshStandardMaterial({ color: '#d9d5cd', roughness: 0.9 }),
      walk: new MeshStandardMaterial({ color: '#c9c3b8', roughness: 0.95 }),
      pink: new MeshStandardMaterial({ color: '#d63d8c', roughness: 0.7 }),
      blue: new MeshStandardMaterial({ color: '#1f86cc', roughness: 0.7 }),
      teal: new MeshStandardMaterial({ color: '#38b9b6', roughness: 0.7 }),
    };
  }, []);
  const { concepcion: fc, alcalde: aj, mabini: am, x0, x1 } = ROADS;
  const len = x1 - x0, cx = (x0 + x1) / 2;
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
      {/* F. Concepcion (between her plot and the park) and Alcalde Jose (south of the park) */}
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
      <mesh geometry={flat(am.x1 - am.x0, 160)} material={m.side} position={[(am.x0 + am.x1) / 2, y + 0.002, 8]} receiveShadow />
      <mesh geometry={g.bar} material={m.line} position={[(am.x0 + am.x1) / 2, y + 0.006, 8]} scale={[160, 1, 1]} rotation-y={Math.PI / 2} />
      {/* sidewalk on her plot's street edge and on the far side of Alcalde Jose */}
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

/** Simple pale blocks where her site plan (p.9) and render p.5 show neighbouring buildings. */
function Neighbours() {
  const ref = useRef<InstancedMesh>(null);
  const blocks = useMemo(() => {
    const r = seeded(5);
    const out: Array<[number, number, number, number, number, number]> = []; // x, z, w, d, h, shade
    const row = (x0: number, x1: number, z0: number, z1: number) => {
      for (let x = x0; x < x1;) {
        const w = 12 + r() * 20, d = 10 + r() * (z1 - z0 - 10), h = 5 + r() * 11;
        out.push([x + w / 2, z0 + d / 2 + r() * Math.max(0, z1 - z0 - d), w, d, h, r()]);
        x += w + 3 + r() * 6;
      }
    };
    row(58, 330, -46, -24);                         // north of F. Concepcion, east of her plot: set back from the curved stair, leaving the gap of p.9
    row(-6, 330, ROADS.alcalde.z1 + 5, 62);        // south of Alcalde Jose
    for (let z = -60; z < 60;) {                    // west of A. Mabini
      const d = 12 + r() * 16, w = 12 + r() * 14, h = 6 + r() * 12;
      out.push([ROADS.mabini.x0 - 4 - w / 2, z + d / 2, w, d, h, r()]); z += d + 4 + r() * 5;
    }
    return out;
  }, []);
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
function clump(seed: number) {
  const g = mergeVertices(new IcosahedronGeometry(1, 3));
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
  const g = clump(seed);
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
      // off the building, except the trees she set in the planters under the two skylights (renders pp. 5, 15)
      .filter(([x, , z]) => (!nearBuilding(x, z, 3.5) || underSkylight(x, z)) && clear(x, z))
      .filter((_, i) => quality === 'high' || i % 2 === 0)
      .map(([x, y, z]) => ({ x, y, z, s: 0.85 + rnd() * 0.45, a: rnd() * Math.PI * 2, h: 3 + rnd() * 1.6 }));
    // bushes that her placeholders put against (or through) the glass and timber drums are moved out to clear them
    const bushes = (planting.bushes as number[][])
      .filter((_, i) => i % (quality === 'high' ? 1 : 3) === 0)
      .map(([x, y, z, ...rest]) => {
        for (const d of Object.values(DRUMS)) {
          const dist = Math.hypot(x - d.x, z - d.z);
          if (dist < d.r + 0.75) {
            if (dist < d.r - 0.2) return null;   // inside the building: drop
            const k = (d.r + 0.8) / Math.max(dist, 0.01);
            return { x: d.x + (x - d.x) * k, y, z: d.z + (z - d.z) * k, s: 0.35 + rnd() * 0.25 };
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
  // planters whose fill is missing from her model: soil under the plants she set in them
  const beds = (planting.beds ?? []) as number[][];
  return (
    <>
      <InstancedTrees trees={trees} bushes={bushes} hedges={hedges} />
      <PlanterFill beds={beds} />
    </>
  );
}

/** Planted soil filling a planter to the height her plants stand at: discs that merge along a bed. */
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

/* ----------------------------------------------------------- roof infill */

/**
 * Her roof is three discs (the two drums and the reception lobe). Over the entrance, between them,
 * her model leaves a wedge open above the middle volume; her plans (p.9 roof shape, p.11) show it
 * roofed. This fills that wedge, just under her roof surfaces, so only the gap shows: terracotta on
 * top, timber soffit below.
 */
function RoofInfill() {
  const geo = useMemo(() => {
    const { admin, lobby, exhibit } = DRUMS;
    const sh = new Shape();
    // corners sit inside the roof discs but clear of the two skylight openings at the drum centres
    const pts: Array<[number, number]> = [[admin.x + 3.6, admin.z - 0.8], [lobby.x, lobby.z], [exhibit.x - 3.6, exhibit.z - 1.7], [exhibit.x - 5.9, -19.6], [admin.x + 6.4, -19.6]];
    // shape in (x, -z) so it lies flat after rotating about x
    sh.moveTo(pts[0][0], -pts[0][1]);
    pts.slice(1).forEach(([x, z]) => sh.lineTo(x, -z));
    const g = new ShapeGeometry(sh);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);
  const mats = useMemo(() => ({
    top: new MeshStandardMaterial({ color: '#b5643f', roughness: 0.85 }),
    soffit: new MeshStandardMaterial({ color: '#6b4a32', roughness: 0.85, side: BackSide }),
  }), []);
  return (
    <group name="roof-infill">
      <mesh geometry={geo} material={mats.top} position-y={ROOF_TOP - 0.02} castShadow receiveShadow />
      <mesh geometry={geo} material={mats.soffit} position-y={ROOF_TOP - 0.07} receiveShadow />
    </group>
  );
}

/* ------------------------------------------------------- interior light */

/**
 * Soft, warm light inside the drums, like her interior renders (p.14): the rooms read as lit
 * through the glass instead of dark. No shadows, so it costs little.
 */
function InteriorLight({ quality }: { quality: Quality }) {
  const { admin, lobby, exhibit } = DRUMS;
  // One light at the centre of each space, its range (r) short of the glass: the drum walls and the deck's
  // glass rail sit about 7.9 m out, and a light reaching them showed as a bright spot on the glass.
  const lights: Array<[number, number, number, number, number]> = [
    [exhibit.x, 2.8, exhibit.z, 30, 6.5], [admin.x, 2.8, admin.z, 22, 6.5], [lobby.x, 2.8, lobby.z, 16, 4.6],
  ];
  return (
    <group name="interior-light">
      {lights.slice(0, quality === 'high' ? lights.length : 2).map(([x, y, z, i, r], k) => (
        <pointLight key={k} position={[x, y, z]} intensity={i} distance={r} decay={2} color="#ffe6cc" />
      ))}
    </group>
  );
}
