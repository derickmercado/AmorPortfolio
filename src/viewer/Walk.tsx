import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Raycaster, Vector3, type Intersection, type Mesh } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { WalkPlace } from './types';
import type { Model } from './model';
import furniture from './rio/walk.json';
import doorways from './rio/doors.json';
import { DRUMS } from './rio/glbLayout';
import { NEIGHBOURS } from './rio/neighbours';

/** Movement asked for by the on-screen pad (the keyboard is read here), -1 to 1. */
export interface WalkInput { forward: number; turn: number }

const EYE = 1.6;           // eye height above the floor, metres
const STEP = 0.32;         // highest step that can be walked up: stairs and kerbs, not chairs
const RADIUS = 0.35;       // how close to a wall you can stand
const BODY = 0.26;         // how close to furniture
const WALK = 2.4, RUN = 6; // metres per second
const { levels, boxes } = furniture as { levels: number[]; boxes: number[][] };
const BLOCKS = NEIGHBOURS.map(([x, z, w, d]) => [-1, x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
const DOORS = doorways as Array<{ name: string; x: number; z: number; r: number }>;

interface Props {
  model: Model;
  input: React.RefObject<WalkInput>;
  /** Where to start; `n` changes on every request, so the same place can be chosen twice. */
  start: { place: WalkPlace; n: number };
  places: WalkPlace[];
  onPlace: (label: string) => void;
}

/**
 * First-person walking: W A S D or arrows (Shift to run) or the on-screen pad, and drag to look. You stay at
 * eye height above the floor. Walls, glass and furniture stop you; office doors slide open as you come near.
 */
export function Walk({ model, input, start, places, onPlace }: Props) {
  const { camera, gl, invalidate } = useThree();
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const s = useRef({ feet: new Vector3(), yaw: 0, pitch: 0, vy: 0, snap: true, name: '' });
  const keys = useRef(new Set<string>());
  const solid = model.solid;
  const leaves = useMemo(() => DOORS.map((_, i) => ({ node: model.scene.getObjectByName(`door-${i}`), open: 0 })), [model]);

  useEffect(() => {
    const { position: p, look } = start.place, st = s.current;
    st.feet.set(p[0], p[1] - EYE, p[2]);
    st.yaw = Math.atan2(p[0] - look[0], p[2] - look[2]);
    st.pitch = Math.atan2(look[1] - p[1], Math.hypot(look[0] - p[0], look[2] - p[2]));
    st.vy = 0; st.snap = true; st.name = '';
    invalidate();
    if (new URLSearchParams(window.location.search).has('debug3d')) (window as unknown as { __walk: unknown }).__walk = { st, boxes, levels, body: BODY };
  }, [start, invalidate]);

  useEffect(() => {
    const el = gl.domElement;
    let last: { x: number; y: number; id: number } | null = null;
    const down = (e: PointerEvent) => { last = { x: e.clientX, y: e.clientY, id: e.pointerId }; el.setPointerCapture(e.pointerId); };
    const move = (e: PointerEvent) => {
      if (!last || e.pointerId !== last.id) return;
      const k = e.pointerType === 'touch' ? 0.006 : 0.0042;
      s.current.yaw -= (e.clientX - last.x) * k;
      s.current.pitch = Math.max(-1.25, Math.min(1.25, s.current.pitch - (e.clientY - last.y) * k));
      last = { x: e.clientX, y: e.clientY, id: last.id };
      invalidate();
    };
    const up = (e: PointerEvent) => { if (last?.id === e.pointerId) last = null; };
    const name = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
    const keyDown = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest?.('input, select, textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (!['w', 'a', 's', 'd', 'q', 'e', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Shift'].includes(name(e))) return;
      keys.current.add(name(e));
      if (e.key.startsWith('Arrow')) e.preventDefault();
      invalidate();
    };
    const keyUp = (e: KeyboardEvent) => keys.current.delete(name(e));
    const clear = () => keys.current.clear();
    const on: Array<[EventTarget, string, (e: never) => void]> = [
      [el, 'pointerdown', down], [el, 'pointermove', move], [el, 'pointerup', up], [el, 'pointercancel', up],
      [window, 'keydown', keyDown], [window, 'keyup', keyUp], [window, 'blur', clear],
    ];
    on.forEach(([t, k, f]) => t.addEventListener(k, f as EventListener));
    return () => on.forEach(([t, k, f]) => t.removeEventListener(k, f as EventListener));
  }, [gl, invalidate]);

  // leaving: doors go back to closed
  useEffect(() => () => leaves.forEach((l) => { if (l.node) { l.node.position.set(0, 0, 0); l.node.rotation.y = 0; } }), [leaves]);

  const ray = useMemo(() => { const r = new Raycaster(); (r as Raycaster & { firstHitOnly: boolean }).firstHitOnly = true; return r; }, []);
  const v = useMemo(() => ({ a: new Vector3(), b: new Vector3(), n: new Vector3(), was: new Vector3(), down: new Vector3(0, -1, 0) }), []);
  const cast = (x: number, y: number, z: number, dir: Vector3, far: number) => {
    ray.set(v.a.set(x, y, z), dir); ray.near = 0; ray.far = far;
    return ray.intersectObjects(solid as Mesh[], false)[0] as Intersection | undefined;
  };
  const slope = (h: Intersection) => v.n.copy(h.face!.normal).transformDirection(h.object.matrixWorld);

  /** Height of the floor under the feet: the first fairly level surface no more than `reach` above them. */
  const floorUnder = (f: Vector3, reach: number) => {
    let y = f.y + reach;
    for (let k = 0; k < 6; k++) {
      const h = cast(f.x, y, f.z, v.down, 60);
      if (!h) return 0;
      if (Math.abs(slope(h).y) > 0.75) return h.point.y;
      y = h.point.y - 0.02;
    }
    return f.y;
  };

  /** Take from `move` whatever would go through a wall, so you slide along it. */
  const alongWalls = (f: Vector3, move: Vector3) => {
    for (let pass = 0; pass < 3; pass++) {
      const len = move.length();
      if (len < 1e-5) return;
      v.b.copy(move).divideScalar(len);
      let hit: Intersection | undefined;
      // straight ahead and to both shoulders, from knee to chest height
      for (const h of [STEP + 0.05, 0.62, 0.95, 1.35]) for (const side of [0, 0.2, -0.2]) {
        const got = cast(f.x - v.b.z * side, f.y + h, f.z + v.b.x * side, v.b, len + RADIUS);
        if (got && (!hit || got.distance < hit.distance) && !DOORS.some((d) => Math.hypot(got.point.x - d.x, got.point.z - d.z) < d.r)) hit = got;
      }
      if (!hit) return;
      const n = slope(hit); n.y = 0;
      if (n.lengthSq() < 1e-6) { move.set(0, 0, 0); return; }
      n.normalize();
      if (n.dot(v.b) > 0) n.negate();
      move.addScaledVector(n, -move.dot(n));
    }
    move.set(0, 0, 0);
  };

  /** Something low in the way, such as a bench: higher than a step, lower than the rays along the walls. */
  const lowThing = (f: Vector3, way: Vector3) => [0, 0.16].some((r) => {
    const h = cast(f.x + way.x * r, f.y + 1.2, f.z + way.z * r, v.down, 1.2 - STEP - 0.03);
    return !!h && !DOORS.some((d) => Math.hypot(h.point.x - d.x, h.point.z - d.z) < d.r);
  });

  /** Push out of furniture; false when there is no room to. */
  const clearOfFurniture = (f: Vector3) => {
    const level = levels.findIndex((y) => Math.abs(f.y - y) < 1);
    for (let pass = 0; pass < 4; pass++) {
      let touched = false;
      for (const [l, x0, z0, x1, z1] of level < 0 ? BLOCKS : [...boxes, ...BLOCKS]) {
        if ((l >= 0 && l !== level) || f.x < x0 - BODY || f.x > x1 + BODY || f.z < z0 - BODY || f.z > z1 + BODY) continue;
        const cx = Math.max(x0, Math.min(x1, f.x)), cz = Math.max(z0, Math.min(z1, f.z));
        const dx = f.x - cx, dz = f.z - cz, d = Math.hypot(dx, dz);
        if (d >= BODY - 1e-4) continue;
        if (d < 1e-6) return false;
        f.x = cx + (dx / d) * BODY; f.z = cz + (dz / d) * BODY;
        touched = true;
      }
      if (!touched) return true;
    }
    return false;
  };

  useFrame((_, delta) => {
    const st = s.current, dt = Math.min(delta, 0.05), k = keys.current, pad = input.current;
    const fwd = (k.has('w') || k.has('ArrowUp') ? 1 : 0) - (k.has('s') || k.has('ArrowDown') ? 1 : 0) + pad.forward;
    const side = (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0);
    const turn = (k.has('ArrowLeft') || k.has('q') ? 1 : 0) - (k.has('ArrowRight') || k.has('e') ? 1 : 0) + pad.turn;
    st.yaw += turn * 1.8 * dt;
    const sin = Math.sin(st.yaw), cos = Math.cos(st.yaw);
    const way = new Vector3(-sin * fwd + cos * side, 0, -cos * fwd - sin * side);
    const total = way.lengthSq() > 0 ? (k.has('Shift') ? RUN : WALK) * dt : 0;
    const subs = Math.max(1, Math.ceil(total / 0.1));   // short steps, so stairs are climbed one by one
    if (total) way.normalize().multiplyScalar(total / subs);
    let falling = false;
    for (let n = 0; n < subs; n++) {
      if (total) {
        v.was.copy(st.feet);
        // straight on; if something low is in the way, along it
        for (const [kx, kz] of [[1, 1], [1, 0], [0, 1], [0, 0]]) {
          const step = way.clone(); step.x *= kx; step.z *= kz;
          alongWalls(v.was, step);
          st.feet.copy(v.was).add(step);
          if (!step.lengthSq() || !lowThing(st.feet, step.clone().normalize())) break;
        }
        const x = st.feet.x, z = st.feet.z;
        if (!clearOfFurniture(st.feet)) st.feet.copy(v.was);
        else if (st.feet.x !== x || st.feet.z !== z) {
          // pushed aside by furniture: not through a wall
          const push = new Vector3(st.feet.x - x, 0, st.feet.z - z), len = push.length();
          alongWalls(v.b.set(x, st.feet.y, z).clone(), push);
          if (push.length() < len * 0.98) st.feet.copy(v.was);
        }
      }
      const floor = floorUnder(st.feet, st.snap ? 0.9 : STEP);
      if (st.snap) { st.feet.y = floor; st.snap = false; }
      else if (floor >= st.feet.y) { st.feet.y = floor; st.vy = 0; } else {
        st.vy -= 9.8 * (dt / subs);
        st.feet.y = Math.max(floor, st.feet.y + st.vy * (dt / subs));
        if (st.feet.y === floor) st.vy = 0; else falling = true;
      }
    }
    camera.position.set(st.feet.x, st.feet.y + EYE, st.feet.z);
    camera.rotation.set(st.pitch, st.yaw, 0, 'YXZ');
    // keep the orbit target just ahead, for the haze and for going back to orbiting
    controls?.target.set(st.feet.x - sin * 4, st.feet.y + EYE + Math.tan(st.pitch) * 4, st.feet.z - cos * 4);

    // office doors slide into the curved wall: turned about the middle of the drum
    let sliding = false;
    leaves.forEach((l, i) => {
      if (!l.node) return;
      const want = Math.hypot(st.feet.x - DOORS[i].x, st.feet.z - DOORS[i].z) < 1.9 && st.feet.y < 2 ? 1 : 0;
      if (Math.abs(want - l.open) < 0.004) return;
      l.open += (want - l.open) * Math.min(1, dt * 7);
      sliding = true;
      const { x, z } = DRUMS.admin, a = (l.open * 0.96) / Math.hypot(DOORS[i].x - x, DOORS[i].z - z), c = Math.cos(a), q = Math.sin(a);
      l.node.rotation.y = a;
      l.node.position.set(x - (c * x + q * z), 0, z - (-q * x + c * z));
    });

    const here = places.filter((p) => Math.abs(st.feet.y - p.zone[1]) < 1.6 && Math.hypot(st.feet.x - p.zone[0], st.feet.z - p.zone[2]) < p.zone[3])
      .sort((a, b) => a.zone[3] - b.zone[3])[0]?.label ?? '';
    if (here !== st.name) { st.name = here; onPlace(here); }
    if (total || turn || falling || sliding) invalidate();
  }, -1);

  return null;
}
