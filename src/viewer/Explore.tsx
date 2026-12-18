import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { BufferGeometry, Matrix4, Mesh, Raycaster, Vector3, type InstancedMesh, type Intersection, type Object3D } from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { ExplorePlace } from './types';

// Bounding-volume trees make each walk-step ray test a few hundred triangles instead of millions.
BufferGeometry.prototype.computeBoundsTree = computeBoundsTree as unknown as typeof BufferGeometry.prototype.computeBoundsTree; // the library's two declarations differ in name only
BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
Mesh.prototype.raycast = acceleratedRaycast;

/** Movement asked for by the on-screen pad (the keyboard is read here). -1..1 each. */
export interface ExploreInput { forward: number; strafe: number; turn: number; run: boolean }

const EYE = 1.6;          // eye height above the floor, metres
const STEP = 0.55;        // highest step that can be walked up (stairs, kerbs)
const RADIUS = 0.35;      // how close to a wall you can stand
const WALK = 2.4, RUN = 7; // metres per second

interface Props {
  url: string;
  input: React.RefObject<ExploreInput>;
  /** A place to jump to; `n` changes on every jump, so the same place can be chosen twice. */
  jump: { place: ExplorePlace; n: number } | null;
  /** Walk through walls and glass. */
  ghost: boolean;
  /** Openings you can walk through although her model draws them closed: [x, z, radius]. */
  doors: Array<[number, number, number]>;
  onReady: () => void;
}

/**
 * First-person exploring: walk with the keyboard (W A S D or arrows, Shift to run) or the
 * on-screen pad, drag to look. You stay at eye height above whatever floor is under you, so
 * stairs and the roof deck can be walked; walls and glass stop you, except at her doors.
 */
export function ExploreControls({ url, input, jump, ghost, doors, onReady }: Props) {
  const { camera, gl } = useThree();
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const { scene: model } = useGLTF(url);
  const colliders = useRef<Object3D[]>([]);
  const ready = useRef(false);
  const s = useRef({ feet: new Vector3(), yaw: 0, pitch: 0, vy: 0, placed: false, snap: false });
  const keys = useRef(new Set<string>());

  // Build the collision trees in short slices, so the page never freezes.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const meshes: Mesh[] = [];
      model.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
      let t = performance.now();
      for (const m of meshes) {
        if (cancelled) return;
        if (!m.geometry.boundsTree) m.geometry.computeBoundsTree();
        // about 0.6 s of work in all (1.6 million triangles): slices of 80 ms, yielding to the page between them
        if (performance.now() - t > 80) { await new Promise((r) => setTimeout(r, 0)); t = performance.now(); }
      }
      colliders.current = meshes;
      ready.current = true;
      onReady();
    })();
    return () => { cancelled = true; };
  }, [model]); // eslint-disable-line react-hooks/exhaustive-deps

  // Drag (mouse or finger) to look round.
  useEffect(() => {
    const el = gl.domElement;
    let last: { x: number; y: number; id: number } | null = null;
    const down = (e: PointerEvent) => { last = { x: e.clientX, y: e.clientY, id: e.pointerId }; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!last || e.pointerId !== last.id) return;
      const k = e.pointerType === 'touch' ? 0.006 : 0.0042;
      s.current.yaw -= (e.clientX - last.x) * k;
      s.current.pitch = Math.max(-1.25, Math.min(1.25, s.current.pitch - (e.clientY - last.y) * k));
      last = { ...last, x: e.clientX, y: e.clientY };
    };
    const up = (e: PointerEvent) => { if (last?.id === e.pointerId) last = null; };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    };
  }, [gl]);

  // Keyboard: W A S D / arrows to walk and turn, Q E to turn, Shift to run.
  useEffect(() => {
    const typing = (e: KeyboardEvent) => (e.target as HTMLElement).closest?.('input, select, textarea');
    const down = (e: KeyboardEvent) => {
      if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (['w', 'a', 's', 'd', 'q', 'e', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift'].includes(k)) {
        keys.current.add(k);
        if (k.startsWith('Arrow')) e.preventDefault();
      }
    };
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const clear = () => keys.current.clear();
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', clear);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); };
  }, []);

  const ray = useMemo(() => { const r = new Raycaster(); (r as Raycaster & { firstHitOnly: boolean }).firstHitOnly = true; return r; }, []);
  const v = useMemo(() => ({ a: new Vector3(), b: new Vector3(), c: new Vector3(), n: new Vector3(), down: new Vector3(0, -1, 0), up: new Vector3(0, 1, 0), m: new Matrix4() }), []);

  /** Snap the feet onto the floor under them (the highest surface no more than STEP above the feet). */
  const floorUnder = (feet: Vector3, reach = STEP) => {
    if (!ready.current) return null;
    ray.set(v.a.set(feet.x, feet.y + reach, feet.z), v.down);
    ray.near = 0; ray.far = reach + 60;
    const hit = ray.intersectObjects(colliders.current, false)[0];
    return hit ? hit.point.y : 0; // nothing of her model below: the site's ground
  };

  // Jump to a chosen place.
  useEffect(() => {
    if (!jump) return;
    const { position: p, look } = jump.place;
    const st = s.current;
    st.feet.set(p[0], p[1] - EYE, p[2]);
    const dx = look[0] - p[0], dy = look[1] - p[1], dz = look[2] - p[2];
    st.yaw = Math.atan2(-dx, -dz);
    st.pitch = Math.atan2(dy, Math.hypot(dx, dz));
    st.vy = 0;
    st.placed = true;
    st.snap = true;   // once the collision trees are ready, land on the surface under the place
  }, [jump]);

  /** World-space normal of a hit face, flattened to the ground plane. */
  const wallNormal = (hit: Intersection) => {
    v.n.copy(hit.face!.normal);
    const obj = hit.object as InstancedMesh;
    if (hit.instanceId !== undefined && obj.isInstancedMesh) { obj.getMatrixAt(hit.instanceId, v.m); v.n.transformDirection(v.m); }
    v.n.transformDirection(obj.matrixWorld);
    v.n.y = 0;
    return v.n.lengthSq() > 1e-6 ? v.n.normalize() : null;
  };
  const inDoor = (p: Vector3) => doors.some(([x, z, r]) => Math.hypot(p.x - x, p.z - z) < r);

  /** Floor height at (x, z) if a person fits there: floor within a step of `y`, nothing overhead, no wall within reach. */
  const openAt = (x: number, z: number, y: number) => {
    ray.set(v.c.set(x, y + STEP, z), v.down); ray.near = 0; ray.far = STEP + 3;
    const floor = ray.intersectObjects(colliders.current, false)[0];
    const fy = floor ? floor.point.y : 0;
    if (fy > y + STEP) return null;
    ray.set(v.c.set(x, fy + 0.05, z), v.up); ray.far = EYE + 0.1;
    if (ray.intersectObjects(colliders.current, false).length) return null;
    for (let a = 0; a < 8; a++) for (const h of [STEP + 0.05, 1.3]) {
      ray.set(v.c.set(x, fy + h, z), v.b.set(Math.cos((a * Math.PI) / 4), 0, Math.sin((a * Math.PI) / 4))); ray.far = RADIUS;
      if (ray.intersectObjects(colliders.current, false).length) return null;
    }
    return fy;
  };
  /** Walking through walls was turned off while inside something: step out to the nearest open floor. */
  const unstick = () => {
    const st = s.current;
    if (!ready.current || openAt(st.feet.x, st.feet.z, st.feet.y) !== null) return;
    for (let r = 0.5; r <= 10; r += 0.5) for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2, x = st.feet.x + Math.cos(a) * r, z = st.feet.z + Math.sin(a) * r;
      const fy = openAt(x, z, st.feet.y);
      if (fy !== null) { st.feet.set(x, fy, z); st.vy = 0; return; }
    }
  };
  useEffect(() => { if (!ghost) unstick(); }, [ghost]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Where a step `move` from `feet` is blocked, slide along the wall instead. */
  const collide = (feet: Vector3, move: Vector3) => {
    for (let pass = 0; pass < 2; pass++) {
      const len = move.length();
      if (len < 1e-6) return move;
      v.b.copy(move).divideScalar(len);
      let hit: Intersection | undefined;
      for (const h of [STEP + 0.05, 1.3]) {   // above the highest step, so steps and kerbs are climbed, not walls
        ray.set(v.a.set(feet.x, feet.y + h, feet.z), v.b);
        ray.near = 0; ray.far = len + RADIUS;
        const first = ray.intersectObjects(colliders.current, false)[0];
        if (first && !inDoor(first.point)) { hit = first; break; }
      }
      if (!hit) return move;
      const n = wallNormal(hit);
      if (!n) return move.set(0, 0, 0);
      if (n.dot(v.b) > 0) n.negate();
      move.addScaledVector(n, -move.dot(n)); // keep only the part along the wall
    }
    return move.set(0, 0, 0);
  };

  useFrame((_, delta) => {
    const st = s.current;
    if (!st.placed) return;
    const dt = Math.min(delta, 0.05);
    const k = keys.current, pad = input.current;
    const fwd = (k.has('w') || k.has('ArrowUp') ? 1 : 0) - (k.has('s') || k.has('ArrowDown') ? 1 : 0) + (pad?.forward ?? 0);
    const side = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0) + (pad?.strafe ?? 0);
    const turn = (k.has('ArrowLeft') || k.has('q') ? 1 : 0) - (k.has('ArrowRight') || k.has('e') ? 1 : 0) + (pad?.turn ?? 0);
    const run = k.has('Shift') || !!pad?.run;
    st.yaw += turn * 1.9 * dt;

    const move = new Vector3();
    const sin = Math.sin(st.yaw), cos = Math.cos(st.yaw);
    move.x = -sin * fwd + cos * side;
    move.z = -cos * fwd - sin * side;
    // move in short sub-steps (at most 12 cm), stepping up after each, so running up a flight of
    // steps climbs them one by one instead of meeting the riser two steps ahead as a wall
    const total = move.lengthSq() > 0 ? (run ? RUN : WALK) * dt : 0;
    const subs = Math.max(1, Math.ceil(total / 0.12));
    if (total > 0) move.normalize().multiplyScalar(total / subs);
    for (let n = 0; n < subs; n++) {
      if (total > 0) {
        const step = move.clone();
        if (!ghost && ready.current) collide(st.feet, step);
        st.feet.add(step);
      }
      // stay on the floor: step up stairs and kerbs, fall gently off ledges. Right after a jump,
      // look further up, so a place set on a planter or a bench lands on top of it, not inside.
      const floor = floorUnder(st.feet, st.snap ? 2.5 : STEP);
      if (floor !== null) st.snap = false;
      if (floor !== null) {
        if (floor >= st.feet.y) { st.feet.y = floor; st.vy = 0; }
        else { st.vy -= 9.8 * (dt / subs); st.feet.y = Math.max(floor, st.feet.y + st.vy * (dt / subs)); if (st.feet.y === floor) st.vy = 0; }
      }
    }

    camera.position.set(st.feet.x, st.feet.y + EYE, st.feet.z);
    camera.rotation.set(st.pitch, st.yaw, 0, 'YXZ');
    // keep the orbit target just ahead, so leaving explore mode orbits round what you were looking at
    if (controls) controls.target.set(st.feet.x - sin * 4, st.feet.y + EYE + Math.tan(st.pitch) * 4, st.feet.z - cos * 4);
  });

  return null;
}
