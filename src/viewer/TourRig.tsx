import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Euler, MathUtils, Matrix4, PerspectiveCamera, Quaternion, Vector3, type CatmullRomCurve3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { routeCurve, routePoints, routeSeconds, type GuideData } from './tourPath';

/** Where the tour should be: a stop, and whether to cut there (cross-fade) instead of flying. `n` changes on every request. */
export interface TourTarget { at: number; instant: boolean; n: number; from: number | null }

interface Props {
  data: GuideData;
  target: TourTarget;
  /** Camera position and look point of a stop (aerial stops are backed off on portrait screens). */
  pose: (i: number) => { position: Vector3; look: Vector3 };
  onArrive: (i: number) => void;
  onSwipe: (dir: 1 | -1) => void;
}

const LOOK_YAW = 0.6, LOOK_PITCH = 0.3;   // drag-to-look limits at a stop (about 35° and 17°)
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * Drives the camera on the guided tour: an eased move of about two seconds along a route checked
 * clear of walls and trees (scripts/sketchup/check-tour.mjs), or a cut for cross-fades. At a stop,
 * dragging looks round a little; a quick horizontal flick goes to the next or previous stop.
 */
export function TourRig({ data, target, pose, onArrive, onSwipe }: Props) {
  const { camera, gl, invalidate } = useThree();
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const st = useRef({
    move: null as null | { curve: CatmullRomCurve3; t0: number; dur: number; q0: Quaternion; look1: Vector3; to: number; long: boolean },
    rest: null as null | { i: number; base: Quaternion },
    yaw: 0, pitch: 0,
    dist: 20,   // distance to what the camera looks at: the orbit target (and the scene's fog) follow it
  });
  const tmp = useMemo(() => ({ m: new Matrix4(), q: new Quaternion(), q2: new Quaternion(), v: new Vector3(), e: new Euler(0, 0, 0, 'YXZ'), up: new Vector3(0, 1, 0) }), []);
  const lookQuat = (from: Vector3, at: Vector3, out: Quaternion) => out.setFromRotationMatrix(tmp.m.lookAt(from, at, tmp.up));

  // indoors and close to the building, a tall narrow screen needs a wider lens to show as much from side to side
  const { width, height } = useThree((s) => s.size);
  const lens = useRef({ from: 0, to: 0, home: 0 });
  const setLens = (fov: number) => {
    if (!(camera instanceof PerspectiveCamera) || Math.abs(camera.fov - fov) < 0.01) return;
    camera.fov = fov; camera.updateProjectionMatrix();
  };
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const home = camera.fov;
    lens.current.home = home;
    return () => { camera.fov = home; camera.updateProjectionMatrix(); };
  }, [camera]);

  // a new stop asked for
  useEffect(() => {
    const s = st.current, { at, instant, from } = target;
    const end = pose(at);
    s.yaw = 0; s.pitch = 0;
    const l = lens.current, across = MathUtils.degToRad(18.5);
    l.from = camera instanceof PerspectiveCamera ? camera.fov : 0;
    l.to = data.stops[at].aerial ? l.home : Math.max(l.home, Math.min(70, 2 * MathUtils.radToDeg(Math.atan((Math.tan(across) * height) / width))));
    s.dist = end.position.distanceTo(end.look);
    if (instant || from === null) {
      camera.position.copy(end.position);
      lookQuat(end.position, end.look, camera.quaternion);
      setLens(l.to);
      s.move = null;
      s.rest = { i: at, base: camera.quaternion.clone() };
      onArrive(at);
    } else {
      // the checked route from the last stop, started from where the camera is now (the same place, or the tour's way in)
      // the tour's way in (from === at) flies straight from the orbit view; otherwise the checked route
      const pts = from === at ? [camera.position.clone(), end.position.clone()] : routePoints(data, from, at);
      pts[0] = camera.position.clone();
      pts[pts.length - 1] = end.position.clone();
      const curve = routeCurve(pts);
      const len = curve.getLength();
      s.move = { curve, t0: performance.now(), dur: routeSeconds(len) * 1000, q0: camera.quaternion.clone(), look1: end.look.clone(), to: at, long: len > 12 };
      s.rest = null;
    }
    if (controls) controls.target.copy(end.look);
    invalidate();
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  // drag to look round at a stop; a quick sideways flick moves on
  useEffect(() => {
    const el = gl.domElement;
    let down: { x: number; y: number; t: number; id: number; yaw: number; pitch: number } | null = null;
    const onDown = (e: PointerEvent) => {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, yaw: st.current.yaw, pitch: st.current.pitch };
      el.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id || !st.current.rest) return;
      const k = e.pointerType === 'touch' ? 0.005 : 0.0035;
      st.current.yaw = Math.max(-LOOK_YAW, Math.min(LOOK_YAW, down.yaw - (e.clientX - down.x) * k));
      st.current.pitch = Math.max(-LOOK_PITCH, Math.min(LOOK_PITCH, down.pitch - (e.clientY - down.y) * k));
      invalidate();
    };
    const onUp = (e: PointerEvent) => {
      if (!down || e.pointerId !== down.id) return;
      const dx = e.clientX - down.x, dy = e.clientY - down.y, dt = performance.now() - down.t;
      if (dt < 350 && Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) {
        st.current.yaw = down.yaw; st.current.pitch = down.pitch;   // a flick is not a look
        onSwipe(dx < 0 ? 1 : -1);
      }
      down = null;
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
    };
  }, [gl, onSwipe, invalidate]);

  useFrame(() => {
    const s = st.current;
    if (s.move) {
      invalidate();
      const m = s.move;
      const t = Math.min(1, (performance.now() - m.t0) / m.dur), e = ease(t);
      const p = m.curve.getPointAt(e);
      camera.position.copy(p);
      setLens(lens.current.from + (lens.current.to - lens.current.from) * e);
      // turn from the starting view to the stop's view; on longer routes look the way you travel in between
      lookQuat(p, m.look1, tmp.q);
      const toEnd = tmp.q2.copy(m.q0).slerp(tmp.q, ease(Math.min(1, t * 1.15)));
      if (m.long && t < 0.97) {
        const ahead = m.curve.getPointAt(Math.min(1, e + 0.06));
        if (ahead.distanceToSquared(p) > 1e-4) {
          ahead.y = p.y + (ahead.y - p.y) * 0.5;   // keep the horizon fairly level
          const travel = lookQuat(p, ahead, new Quaternion());
          toEnd.slerp(travel, Math.sin(Math.PI * t) * 0.75);
        }
      }
      camera.quaternion.copy(toEnd);
      if (t >= 1) {
        s.move = null;
        lookQuat(camera.position, m.look1, camera.quaternion);
        s.rest = { i: m.to, base: camera.quaternion.clone() };
        onArrive(m.to);
      }
    } else if (s.rest) {
      // the stop's view, turned by the drag-to-look offsets
      tmp.e.setFromQuaternion(s.rest.base, 'YXZ');
      tmp.e.y += s.yaw; tmp.e.x = Math.max(-1.4, Math.min(1.4, tmp.e.x + s.pitch));
      camera.quaternion.setFromEuler(tmp.e);
    }
    if (controls) {
      // keep the orbit target ahead of the camera, so ending the tour orbits round what you were looking at
      const d = s.move ? s.move.look1.distanceTo(camera.position) : s.dist;
      tmp.v.set(0, 0, -Math.max(2, d)).applyQuaternion(camera.quaternion).add(camera.position);
      controls.target.copy(tmp.v);
    }
  }, -1);   // before the scene's own per-frame work (its fog follows the camera), so a jump never shows a stale frame

  return null;
}
