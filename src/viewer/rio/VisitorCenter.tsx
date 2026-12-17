import { useLayoutEffect, useMemo, useRef } from 'react';
import { CylinderGeometry, Euler, Matrix4, MeshStandardMaterial, Quaternion, RingGeometry, Vector3, type InstancedMesh, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ringGeometry, Shrub, TallTree } from '../shared';
import type { RioPart } from './looks';
import { arcSolid, outlineGeometry, type Circle } from './geom';

const TAU = Math.PI * 2;
import {
  CANOPY_Y, DECK, DECK_TOP, deg, ENTRANCE, FLOOR, MIDDLE_H, OUTLINE, polar, RAIL, RUNS, STAIR, stairHeight, VISITOR, WALL_H, type Drum,
} from './layout';

/**
 * The visitor's center, traced from her floor plan and roof deck plan (p.11), with
 * the rooms, furniture and finishes read off her sections (p.12), elevations (p.13)
 * and interior renders (pp. 14–15). Furniture is indicative: simple shapes standing
 * where her plan draws them.
 */

type Mats = Record<RioPart, Material>;
const { admin, lobby, exhibit } = VISITOR;
const H = WALL_H - FLOOR;

/** A curved wall round a drum's centre. `m` is one material, or [outer face, inner face, edges]. */
function Arc({ c, r, t, a0, a1, y0 = FLOOR, y1 = WALL_H, m, shadow = true }: {
  c: { x: number; z: number }; r: number; t: number; a0: number; a1: number; y0?: number; y1?: number; m: Material | Material[]; shadow?: boolean;
}) {
  const g = useMemo(() => arcSolid(r, t, a0, a1, y0, y1), [r, t, a0, a1, y0, y1]);
  const mats = Array.isArray(m) ? m : [m, m, m];
  return <mesh geometry={g} position={[c.x, 0, c.z]} material={mats} castShadow={shadow} receiveShadow />;
}

/** A box standing at polar (r, a) round a drum; its width runs along the curve. */
function Box({ c, r, a, w, h, d, y = FLOOR, m, turn = 0 }: { c: { x: number; z: number }; r: number; a: number; w: number; h: number; d: number; y?: number; m: Material; turn?: number }) {
  return (
    <mesh position={polar(c, r, a, y + h / 2)} rotation-y={-(a + Math.PI / 2) + turn} material={m} castShadow receiveShadow>
      <boxGeometry args={[w, h, d]} />
    </mesh>
  );
}

/** A chair at p, its sitter facing angle `face` (plan angle). Armchairs are upholstered blocks (lounge, p.14). */
function Chair({ p, face, m, arm = false }: { p: [number, number, number]; face: number; m: Material; arm?: boolean }) {
  return (
    <group position={p} rotation-y={-face}>
      {arm ? (
        <>
          <mesh position={[0, 0.22, 0]} material={m} castShadow receiveShadow><boxGeometry args={[0.8, 0.44, 0.82]} /></mesh>
          <mesh position={[-0.33, 0.62, 0]} material={m} castShadow><boxGeometry args={[0.16, 0.5, 0.82]} /></mesh>
          {[-0.34, 0.34].map((z) => <mesh key={z} position={[0.05, 0.58, z]} material={m} castShadow><boxGeometry args={[0.66, 0.3, 0.14]} /></mesh>)}
        </>
      ) : (
        <>
          <mesh position={[0, 0.45, 0]} material={m} castShadow receiveShadow><boxGeometry args={[0.46, 0.07, 0.46]} /></mesh>
          <mesh position={[-0.21, 0.76, 0]} material={m} castShadow><boxGeometry args={[0.05, 0.55, 0.44]} /></mesh>
          <mesh position={[0, 0.21, 0]} material={m}><cylinderGeometry args={[0.03, 0.03, 0.42, 6]} /></mesh>
        </>
      )}
    </group>
  );
}

/** Round downlights set into a ceiling, in rings round a drum. */
function Downlights({ c, rings }: { c: { x: number; z: number }; rings: Array<[number, number]> }) {
  const mat = useMemo(() => new MeshStandardMaterial({ color: '#ffffff', emissive: '#fff4e0', emissiveIntensity: 1.6 }), []);
  const ref = useRef<InstancedMesh>(null);
  const pts = rings.flatMap(([r, n]) => Array.from({ length: n }, (_, i) => polar(c, r, (i / n) * Math.PI * 2 + 0.2, WALL_H - 0.012)));
  useLayoutEffect(() => {
    const m = new Matrix4(), q = new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0)), one = new Vector3(1, 1, 1);
    pts.forEach((p, i) => { m.compose(new Vector3(...p), q, one); ref.current!.setMatrixAt(i, m); });
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [pts]);
  return <instancedMesh ref={ref} args={[undefined, undefined, pts.length]} material={mat}><circleGeometry args={[0.09, 16]} /></instancedMesh>;
}

/** A straight radial partition from r0 to r1 at angle a. */
function Radial({ c, a, r0, r1, m, h = H }: { c: Circle; a: number; r0: number; r1: number; m: Material; h?: number }) {
  return <Box c={c} r={(r0 + r1) / 2} a={a} w={0.15} h={h} d={r1 - r0} m={m} />;
}

/** Instanced vertical mullions along an arc. */
function Mullions({ c, r, a0, a1, y0, h, spacing, mat }: { c: Circle; r: number; a0: number; a1: number; y0: number; h: number; spacing: number; mat: Material }) {
  const ref = useRef<InstancedMesh>(null);
  const n = Math.max(2, Math.round((Math.abs(a1 - a0) * r) / spacing) + 1);
  useLayoutEffect(() => {
    const m = new Matrix4(), q = new Quaternion(), e = new Euler(), one = new Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const a = a0 + ((a1 - a0) * i) / (n - 1);
      q.setFromEuler(e.set(0, -a, 0));
      m.compose(new Vector3(c.x + Math.cos(a) * r, y0 + h / 2, c.z + Math.sin(a) * r), q, one);
      ref.current!.setMatrixAt(i, m);
    }
    ref.current!.instanceMatrix.needsUpdate = true;
  }, [n, c, r, a0, a1, y0, h]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, n]} material={mat} castShadow>
      <boxGeometry args={[0.1, h, 0.08]} />
    </instancedMesh>
  );
}

/** Glazing along an arc: glass, mullions, head and sill frames. */
function Glazing({ c, a0, a1, y0 = FLOOR, y1 = WALL_H, mats, spacing = 1.2 }: { c: Drum; a0: number; a1: number; y0?: number; y1?: number; mats: Mats; spacing?: number }) {
  const r = c.r - 0.08;
  return (
    <>
      <Arc c={c} r={r} t={0.03} a0={a0} a1={a1} y0={y0} y1={y1} m={mats.glass} shadow={false} />
      <Mullions c={c} r={r} a0={a0} a1={a1} y0={y0} h={y1 - y0} spacing={spacing} mat={mats.mullion} />
      <Arc c={c} r={r} t={0.12} a0={a0} a1={a1} y0={y0} y1={y0 + 0.12} m={mats.mullion} />
      <Arc c={c} r={r} t={0.12} a0={a0} a1={a1} y0={y1 - 0.14} y1={y1} m={mats.mullion} />
    </>
  );
}

/* ------------------------------------------------------------- shell */

function Shell({ mats }: { mats: Mats }) {
  const geo = useMemo(() => ({
    floor: outlineGeometry(OUTLINE, [], FLOOR),
    slab: outlineGeometry(OUTLINE, [{ ...admin, r: 1.7 }, { ...exhibit, r: 2.3 }], DECK),
    deckTop: outlineGeometry(OUTLINE, [{ ...admin, r: 1.7 }, { ...exhibit, r: 2.3 }], 0),
  }), []);
  const [adminRun] = RUNS[0];
  const lobbyNorth = RUNS[1].find((r) => r !== ENTRANCE.run)!;
  const [exhibitRun] = RUNS[2];
  const { run, mid, door } = ENTRANCE;
  // a dark column at each of the four pinches where the drums meet
  const pinches = [
    polar(admin, admin.r - 0.12, adminRun[0]), polar(admin, admin.r - 0.12, adminRun[1]),
    polar(exhibit, exhibit.r - 0.12, exhibitRun[0]), polar(exhibit, exhibit.r - 0.12, exhibitRun[1]),
  ];
  return (
    <group name="shell">
      <mesh geometry={geo.floor} material={[mats.intFloor, mats.planter]} receiveShadow castShadow />
      {/* timber administrative wing, plastered inside */}
      <Arc c={admin} r={admin.r - 0.15} t={0.3} a0={adminRun[0]} a1={adminRun[1]} m={[mats.cladding, mats.plaster, mats.cladding]} />
      {/* reception lobe: solid timber behind the desk, glazed entrance on the street side */}
      <Arc c={lobby} r={lobby.r - 0.15} t={0.3} a0={lobbyNorth[0]} a1={lobbyNorth[1]} m={[mats.cladding, mats.intTimber, mats.cladding]} />
      <Glazing c={lobby} a0={run[0]} a1={mid - door} mats={mats} spacing={1} />
      <Glazing c={lobby} a0={mid + door} a1={run[1]} mats={mats} spacing={1} />
      <Glazing c={lobby} a0={mid - door} a1={mid + door} y0={2.75} mats={mats} spacing={0.9} />
      {/* door frame */}
      {[mid - door, mid + door].map((a) => (
        <Box key={a} c={lobby} r={lobby.r - 0.08} a={a} w={0.14} h={2.45} d={0.16} m={mats.mullion} />
      ))}
      {/* glazed exhibition drum */}
      <Glazing c={exhibit} a0={exhibitRun[0]} a1={exhibitRun[1]} mats={mats} spacing={1.25} />
      {pinches.map((p, i) => (
        <mesh key={i} position={[p[0], FLOOR + H / 2, p[2]]} material={mats.mullion} castShadow>
          <cylinderGeometry args={[0.2, 0.2, H, 16]} />
        </mesh>
      ))}
      {/* roof deck slab: white ceiling below, dark band on its edge, tiled deck on top */}
      <mesh geometry={geo.slab} position-y={WALL_H} material={[mats.ceiling, mats.fascia]} castShadow receiveShadow />
      <mesh geometry={geo.deckTop} position-y={DECK_TOP + 0.005} material={mats.floor} receiveShadow />
    </group>
  );
}

/* --------------------------------------------------------- interiors */

/** Administrative wing: offices in a ring round a planted court, open to reception (plan p.11). */
function AdminRooms({ mats }: { mats: Mats }) {
  const m = mats.plaster, ri = 3.7, ro = admin.r - 0.3;
  // inner ring wall with a door into each room
  const ring: Array<[number, number]> = [[63, 114], [130, 157], [173, 197], [213, 292], [308, 324]];
  return (
    <group name="admin-rooms">
      {ring.map(([a0, a1]) => <Arc key={a0} c={admin} r={ri} t={0.15} a0={deg(a0)} a1={deg(a1)} m={m} />)}
      {[94, 146, 180, 226, 315].map((a) => <Radial key={a} c={admin} a={deg(a)} r0={ri} r1={ro} m={m} />)}
      <Radial c={admin} a={deg(63)} r0={ri} r1={5.6} m={m} />
      <Radial c={admin} a={deg(63)} r0={6.6} r1={ro} m={m} />
      {/* planted court */}
      <Arc c={admin} r={admin.core! - 0.1} t={0.25} a0={0} a1={Math.PI * 2} y0={FLOOR} y1={FLOOR + 0.5} m={mats.planter} />
      <mesh position={[admin.x, FLOOR + 0.42, admin.z]} material={mats.soil}><cylinderGeometry args={[admin.core! - 0.22, admin.core! - 0.22, 0.05, 24]} /></mesh>
      {/* administrative office */}
      <Box c={admin} r={5.4} a={deg(262)} w={1.9} h={0.76} d={0.8} m={mats.wood} />
      <Chair p={polar(admin, 6.15, deg(262), FLOOR)} face={deg(262) + Math.PI} m={mats.fabric} />
      <Box c={admin} r={6.95} a={deg(285)} w={1.3} h={1.9} d={0.45} m={mats.white} />
      <Box c={admin} r={6.95} a={deg(298)} w={1.3} h={1.9} d={0.45} m={mats.white} />
      <Chair p={polar(admin, 4.6, deg(244), FLOOR)} face={deg(262)} m={mats.fabric} arm />
      {/* staff room: two desks back to back */}
      <Box c={admin} r={5.4} a={deg(203)} w={1.5} h={0.76} d={1.3} m={mats.wood} />
      <Box c={admin} r={5.4} a={deg(203)} w={0.06} h={0.45} d={1.3} y={FLOOR + 0.76} m={mats.white} />
      {/* security office */}
      <Box c={admin} r={6.6} a={deg(163)} w={2} h={0.8} d={0.8} m={mats.fabric} />
      <Box c={admin} r={5.2} a={deg(170)} w={1} h={0.76} d={0.6} m={mats.wood} />
      {/* conference room: oval table and eight chairs */}
      <mesh position={polar(admin, 5.45, deg(120), FLOOR + 0.74)} rotation-y={-deg(120) - Math.PI / 2} scale={[1.6, 1, 0.75]} material={mats.wood} castShadow>
        <cylinderGeometry args={[1, 1, 0.05, 32]} />
      </mesh>
      {[-1.15, -0.4, 0.4, 1.15].flatMap((u) => [-1, 1].map((s) => {
        const a = deg(120), t = polar(admin, 5.45, a);
        const p: [number, number, number] = [t[0] - Math.sin(a) * u + Math.cos(a) * s * 1.05, FLOOR, t[2] + Math.cos(a) * u + Math.sin(a) * s * 1.05];
        return <Chair key={`${u}${s}`} p={p} face={a + (s > 0 ? Math.PI : 0)} m={mats.fabric} />;
      }))}
      {/* restroom */}
      <Box c={admin} r={5.0} a={deg(88)} w={0.4} h={0.8} d={0.6} m={mats.white} />
      <Box c={admin} r={6.3} a={deg(88)} w={0.5} h={0.85} d={0.4} m={mats.white} />
    </group>
  );
}

/** Reception lobe: white curved desk before a timber wall with the centre's name and two green walls (render p.14). */
function Reception({ mats, sign }: { mats: Mats; sign?: Material }) {
  const desk = { x: lobby.x + 0.69, z: lobby.z - 2.67, r: 1 };
  const behind = Math.atan2(desk.z - lobby.z, desk.x - lobby.x); // wall angle behind the desk
  const wr = lobby.r - 0.31;
  const signPos = polar(lobby, wr - 0.32, behind, 2.85); // flat sign in front of the curved wall
  return (
    <group name="reception">
      <Arc c={desk} r={1} t={0.4} a0={0.25} a1={Math.PI - 0.25} y0={FLOOR} y1={FLOOR + 1.05} m={mats.desk} />
      <Chair p={polar(desk, 0.4, -Math.PI / 2, FLOOR)} face={Math.PI / 2} m={mats.fabric} />
      {[-0.62, 0.62].map((k) => (
        <Arc key={k} c={lobby} r={wr} t={0.05} a0={behind + k - 0.26} a1={behind + k + 0.26} y0={FLOOR + 0.1} y1={WALL_H - 0.3} m={[mats.green, mats.green, mats.green]} />
      ))}
      {sign && (
        <mesh position={signPos} rotation-y={Math.atan2(-Math.cos(behind), -Math.sin(behind))} material={sign}>
          <planeGeometry args={[2.8, 0.35]} />
        </mesh>
      )}
    </group>
  );
}

/** Exhibition drum: curved exhibition wall, central planter bench, charging station, resting lounge (plan p.11, renders p.14). */
function Exhibition({ mats }: { mats: Mats }) {
  const posters = [mats.posterA, mats.posterB, mats.posterC, mats.posterB, mats.posterA];
  const wallR = 4.3;
  const benchA = { x: exhibit.x - 5.3, z: exhibit.z + 0.6 }, benchB = { x: exhibit.x - 3.6, z: exhibit.z + 2.8 };
  return (
    <group name="exhibition">
      {/* exhibition wall, with framed panels facing the glazing */}
      <Arc c={exhibit} r={wallR} t={0.2} a0={deg(-85)} a1={deg(45)} y0={FLOOR} y1={FLOOR + 3.1} m={mats.plaster} />
      {posters.map((pm, i) => {
        const a = deg(-62 + i * 23);
        const p = polar(exhibit, wallR + 0.12, a, FLOOR + 1.75);
        return (
          <group key={i} position={p} rotation-y={Math.atan2(Math.cos(a), Math.sin(a))}>
            <mesh material={mats.fascia} position-z={-0.005}><planeGeometry args={[1.36, 1.66]} /></mesh>
            <mesh material={pm}><planeGeometry args={[1.25, 1.55]} /></mesh>
          </group>
        );
      })}
      <Radial c={exhibit} a={deg(41)} r0={wallR + 0.1} r1={exhibit.r - 0.15} m={mats.plaster} h={3.1} />
      {/* display plinths with glass cases */}
      {[-40, -12, 18].map((a) => (
        <group key={a}>
          <Box c={exhibit} r={5.9} a={deg(a)} w={0.55} h={1} d={0.55} m={mats.white} />
          <Box c={exhibit} r={5.9} a={deg(a)} w={0.5} h={0.45} d={0.5} y={FLOOR + 1} m={mats.rail} />
        </group>
      ))}
      {/* central planter with a pink bench round it, under the skylight */}
      <Arc c={exhibit} r={1.85} t={0.5} a0={0} a1={Math.PI * 2} y0={FLOOR} y1={FLOOR + 0.45} m={mats.pink} />
      <mesh position={[exhibit.x, FLOOR + 0.4, exhibit.z]} material={mats.soil}><cylinderGeometry args={[1.58, 1.58, 0.05, 32]} /></mesh>
      {[0, 1, 2, 3, 4, 5].map((i) => <Shrub key={i} position={polar(exhibit, 1.05, i * 1.05 + 0.4, FLOOR + 0.4)} r={0.42} variant={i} />)}
      {/* Wi-Fi / charging station: two curved benches round charging posts */}
      <Arc c={benchA} r={1.1} t={0.5} a0={-Math.PI / 2} a1={Math.PI / 2} y0={FLOOR} y1={FLOOR + 0.45} m={mats.wood} />
      <Arc c={benchB} r={1.1} t={0.5} a0={Math.PI / 2} a1={Math.PI * 1.5} y0={FLOOR} y1={FLOOR + 0.45} m={mats.wood} />
      {[benchA, benchB].map((b, i) => (
        <mesh key={i} position={[b.x, FLOOR + 0.55, b.z]} material={mats.mullion} castShadow><cylinderGeometry args={[0.14, 0.18, 1.1, 12]} /></mesh>
      ))}
      {/* resting lounge: armchairs and side tables along the glazing */}
      {[104, 90, 74, 60].map((a) => <Chair key={a} p={polar(exhibit, 6.15, deg(a), FLOOR)} face={deg(a) + Math.PI} m={mats.fabric} arm />)}
      {[97, 67].map((a) => (
        <mesh key={a} position={polar(exhibit, 6.1, deg(a), FLOOR + 0.25)} material={mats.white} castShadow><cylinderGeometry args={[0.25, 0.25, 0.5, 20]} /></mesh>
      ))}
      {/* notice board / community information area: boards on easels */}
      {[-128, -112, -96].map((a, i) => (
        <group key={a} position={polar(exhibit, 5.4, deg(a), FLOOR)} rotation-y={Math.atan2(-Math.cos(deg(a)), -Math.sin(deg(a)))}>
          <mesh position={[0, 1.45, 0]} rotation-x={-0.12} material={posters[(i + 1) % 3]} castShadow><boxGeometry args={[0.9, 1.15, 0.03]} /></mesh>
          {[-0.35, 0.35].map((x) => <mesh key={x} position={[x, 0.85, -0.05]} rotation-x={-0.12} material={mats.wood}><boxGeometry args={[0.04, 1.75, 0.04]} /></mesh>)}
        </group>
      ))}
      {/* gold ring sculpture on a plinth (render p.14) */}
      <group position={polar(exhibit, 3.2, deg(-118), FLOOR)}>
        <mesh position-y={0.4} material={mats.white} castShadow><boxGeometry args={[0.7, 0.8, 0.7]} /></mesh>
        <mesh position={[0, 1.4, 0]} material={mats.gold} castShadow><torusGeometry args={[0.45, 0.05, 10, 40]} /></mesh>
        <mesh position={[0.18, 1.55, 0]} rotation-y={0.9} material={mats.gold} castShadow><torusGeometry args={[0.42, 0.05, 10, 40]} /></mesh>
      </group>
    </group>
  );
}

/* ---------------------------------------------------------- roof deck */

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
    <group position={[d.x, DECK_TOP, d.z]}>
      <instancedMesh ref={refs.top} args={[undefined, undefined, n]} material={mats.tableTop} castShadow><cylinderGeometry args={[0.5, 0.5, 0.04, 24]} /></instancedMesh>
      <instancedMesh ref={refs.leg} args={[undefined, undefined, n]} material={mats.tableLeg}><cylinderGeometry args={[0.04, 0.12, 0.74, 8]} /></instancedMesh>
      <instancedMesh ref={refs.seat} args={[undefined, undefined, n * 4]} material={mats.chair} castShadow><boxGeometry args={[0.42, 0.06, 0.42]} /></instancedMesh>
      <instancedMesh ref={refs.back} args={[undefined, undefined, n * 4]} material={mats.chair} castShadow><boxGeometry args={[0.42, 0.55, 0.05]} /></instancedMesh>
    </group>
  );
}

/** Ring canopy on posts over a drum's roof deck, open over the tree (pp. 12–13, 15). */
function Canopy({ d, inner, mats }: { d: Drum; inner: number; mats: Mats }) {
  const g = useMemo(() => ({
    canopy: ringGeometry(d.r + 0.7, inner, 0.22, 96),
    soffit: new RingGeometry(inner, d.r + 0.7, 96, 1),
    post: new CylinderGeometry(0.09, 0.09, CANOPY_Y - DECK_TOP, 10),
    planter: ringGeometry((d.core ?? 0) + 0.65, (d.core ?? 0) + 0.35, 0.5),
  }), [d, inner]);
  return (
    <group position={[d.x, 0, d.z]}>
      <mesh geometry={g.canopy} position-y={CANOPY_Y} material={[mats.canopy, mats.white]} castShadow receiveShadow />
      <mesh geometry={g.soffit} rotation-x={Math.PI / 2} position-y={CANOPY_Y - 0.005} material={mats.soffit} />
      <mesh geometry={g.planter} position-y={DECK_TOP} material={mats.planter} castShadow receiveShadow />
      {Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.3, rr = d.r - 1.2;
        return <mesh key={i} geometry={g.post} position={[Math.cos(a) * rr, DECK_TOP + (CANOPY_Y - DECK_TOP) / 2, Math.sin(a) * rr]} material={mats.post} castShadow />;
      })}
    </group>
  );
}

/** Glass balustrade with a dark handrail along the roof deck edge, open where the stair arrives. */
function DeckRail({ mats }: { mats: Mats }) {
  const gap: [number, number] = [STAIR.top - STAIR.landing + 0.02, STAIR.top - 0.02];
  const pieces: Array<[Drum, number, number]> = [];
  RUNS.forEach((runs, i) => runs.forEach(([a0, a1]) => {
    const c = [admin, lobby, exhibit][i];
    while (c === exhibit && gap[0] < a0) { gap[0] += TAU; gap[1] += TAU; }
    if (c === exhibit && gap[0] > a0 && gap[1] < a1) { pieces.push([c, a0, gap[0]], [c, gap[1], a1]); } else pieces.push([c, a0, a1]);
  }));
  return (
    <group name="deck-rail">
      {pieces.map(([c, a0, a1], i) => (
        <group key={i}>
          <Arc c={c} r={c.r - 0.1} t={0.025} a0={a0} a1={a1} y0={DECK_TOP} y1={DECK_TOP + RAIL} m={mats.rail} shadow={false} />
          <Arc c={c} r={c.r - 0.1} t={0.07} a0={a0} a1={a1} y0={DECK_TOP + RAIL - 0.05} y1={DECK_TOP + RAIL + 0.02} m={mats.handrail} />
        </group>
      ))}
    </group>
  );
}

/* -------------------------------------------------------------- stair */

/**
 * Curved external stair up the exhibition drum to the roof deck: solid treads on a
 * solid base, a curved parapet on the outer side and a landing that meets the deck
 * edge where the balustrade opens (roof deck plan p.11, right elevation p.13).
 */
function CurvedStair({ mats }: { mats: Mats }) {
  const { bottom, top, ri, width, landing, steps } = STAIR;
  const rm = ri + width / 2, ro = ri + width;
  const geo = useMemo(() => {
    const da = (bottom - top) / steps, rise = DECK_TOP / steps;
    const parts = Array.from({ length: steps - 1 }, (_, i) => arcSolid(rm, width, bottom - i * da, bottom - (i + 1) * da, 0, rise * (i + 1)));
    parts.push(arcSolid(rm, width, top + da, top - landing, 0, DECK_TOP)); // last tread and landing at deck level
    const stair = mergeGeometries(parts.map((p) => { p.clearGroups(); return p; }))!;
    const parapet = arcSolid(ro + 0.08, 0.16, bottom + 0.02, top - landing - 0.08, 0, (a) => stairHeight(a) + 1.05);
    const end = arcSolid(rm + 0.04, width + 0.08, top - landing, top - landing - 0.08, DECK_TOP - 0.3, DECK_TOP + 1.05);
    parapet.clearGroups(); end.clearGroups();
    return { stair, parapet, end };
  }, [bottom, top, rm, ro, width, landing, steps]);
  return (
    <group position={[exhibit.x, 0, exhibit.z]} name="stair">
      <mesh geometry={geo.stair} material={mats.stair} castShadow receiveShadow />
      <mesh geometry={geo.parapet} material={mats.stair} castShadow receiveShadow />
      <mesh geometry={geo.end} material={mats.stair} castShadow receiveShadow />
    </group>
  );
}

/* ------------------------------------------------------------ building */

export function VisitorCenter({ mats, real, sign }: { mats: Mats; real: boolean; sign?: Material }) {
  const middle = useMemo(() => ({
    wall: new CylinderGeometry(2.4, 2.4, MIDDLE_H, 48),
    roof: new CylinderGeometry(2.8, 2.8, 0.18, 48),
  }), []);
  return (
    <group name="visitor-center">
      <Shell mats={mats} />
      <AdminRooms mats={mats} />
      <Reception mats={mats} sign={sign} />
      <Exhibition mats={mats} />
      <DeckRail mats={mats} />
      <Canopy d={admin} inner={2.4} mats={mats} />
      <Canopy d={exhibit} inner={2.7} mats={mats} />
      {real && <DeckFurniture d={admin} mats={mats} />}
      {real && <DeckFurniture d={exhibit} mats={mats} />}
      {/* the smaller middle volume over reception, standing on the roof deck */}
      <mesh geometry={middle.wall} position={[lobby.x, DECK_TOP + MIDDLE_H / 2, lobby.z]} material={mats.middle} castShadow receiveShadow />
      <mesh geometry={middle.roof} position={[lobby.x, DECK_TOP + MIDDLE_H, lobby.z]} material={mats.canopy} castShadow receiveShadow />
      {/* trees rising from the planted courts through the deck and canopy openings */}
      <TallTree position={[admin.x, FLOOR, admin.z]} trunk={8.6} crown={1.7} />
      <TallTree position={[exhibit.x, FLOOR, exhibit.z]} trunk={8.4} crown={1.55} variant={1} />
      <CurvedStair mats={mats} />
      {real && <Downlights c={lobby} rings={[[2.6, 7]]} />}
      {real && <Downlights c={exhibit} rings={[[3.4, 12], [5.6, 18]]} />}
      {real && <Downlights c={admin} rings={[[5.5, 16], [2.6, 8]]} />}
      {/* soft light inside, so the rooms read through the glazing and on the tour */}
      {real && [[admin.x + 2, admin.z], [lobby.x, lobby.z], [exhibit.x - 2, exhibit.z - 2], [exhibit.x + 2.5, exhibit.z + 3]].map(([x, z], i) => (
        <pointLight key={i} position={[x, WALL_H - 0.5, z]} intensity={14} distance={11} decay={1.6} color="#fff3e2" />
      ))}
    </group>
  );
}
