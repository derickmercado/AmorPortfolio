import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { EffectComposer, N8AO } from '@react-three/postprocessing';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CatmullRomCurve3, Plane, Spherical, Vector3 } from 'three';
import gsap from 'gsap';
import type { Project, PortfolioImage } from '../content/types';
import type { ExplorePlace, ViewerConfig } from './types';
import { Scene, type Quality } from './Scene';
import { Picture } from '../components/Picture';
import { ZoomViewer } from '../components/ZoomViewer';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Reset, Close, Cube, Exit, Explode, Film, Ghost, Info, Minus, Next, Pause, Play, Plus, Prev, Sheets, Slice, Steps, Stop, Swatch, Track, Walk } from '../components/Icons';
import type { ExploreInput } from './Explore';
import { TourRig, type TourTarget } from './TourRig';
import './viewer.css';

type PanelId = 'views' | 'section' | 'materials' | 'drawings' | 'info' | 'feature' | 'tour' | 'explore';

interface Props {
  project: Project;
  config: ViewerConfig;
  glb: boolean;
  /** Rendered next to the toolbar, e.g. the Render / 3D switch. */
  extraControls?: ReactNode;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = () => window.matchMedia('(pointer: coarse)').matches;

function Loader() {
  const { active, progress } = useProgress();
  if (!active) return null;
  return <div className="viewer__loading" role="status">Loading 3D model… {Math.round(progress)}%</div>;
}

export default function Viewer({ project, config, glb, extraControls }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const controls = useRef<OrbitControlsImpl | null>(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(false);
  const [visible, setVisible] = useState(true);
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [finish, setFinish] = useState(glb ? 'original' : config.defaultFinish ?? 'clay');
  // A real model keeps its own materials; the massing studies only apply to the simplified model.
  const finishes = useMemo(() => (glb
    ? [{ id: 'original', label: 'Model materials', original: true }, { id: 'clay', label: 'White clay', original: true, note: 'Every surface in neutral white.' }]
    : config.finishes), [glb, config.finishes]);
  // her own model is not placed exactly where the traced massing model is: it has its own views, stops and points
  const views = useMemo(() => (glb && config.glbViews ? config.glbViews : config.views), [config, glb]);
  const infoPoints = useMemo(() => (glb && config.glbInfoPoints ? config.glbInfoPoints : config.infoPoints), [config, glb]);
  const [view, setView] = useState(config.defaultView);
  // free exploring of her model (see below)
  const explore = glb ? config.explore : undefined;
  const [exploring, setExploring] = useState(false);
  const [exploreReady, setExploreReady] = useState(false);
  const [ghost, setGhost] = useState(false);
  const [running, setRunning] = useState(false);
  const [jump, setJump] = useState<{ place: ExplorePlace; n: number } | null>(null);
  const exploreInput = useRef<ExploreInput>({ forward: 0, strafe: 0, turn: 0, run: false });
  /** Hand the camera back to the orbit controls (a preset view or an information point was chosen). */
  const leaveExplore = () => {
    setExploring(false);
    setJump(null);
    setGhost(false);
    setRunning(false);
    Object.assign(exploreInput.current, { forward: 0, strafe: 0, turn: 0, run: false });
    if (controls.current) controls.current.enabled = true;
  };
  const [cut, setCut] = useState<{ mode: string; value: number } | null>(null);
  const [showInfo, setShowInfo] = useState(false);
  const [selectedInfo, setSelectedInfo] = useState<string | null>(null);
  const [orbitOn, setOrbitOn] = useState(() => !reducedMotion());
  const [interacting, setInteracting] = useState(false);
  const [zoom, setZoom] = useState<{ items: PortfolioImage[]; index: number } | null>(null);
  const feature = config.feature;
  const steps = project.feature.type === 'massing-steps' ? project.feature.steps : [];
  const [featureValue, setFeatureValue] = useState(() => (feature?.kind === 'steps' ? steps.length - 1 : 0));
  const [riding, setRiding] = useState(false);
  const rideTween = useRef<gsap.core.Tween | null>(null);
  const touchOnly = useMemo(coarse, []);
  const quality: Quality = useMemo(() => (coarse() || window.innerWidth < 768 ? 'low' : 'high'), []);

  /* ---------------------------------------------------- section plane */
  const plane = useMemo(() => new Plane(new Vector3(0, 0, -1), 0), []);
  const none = useMemo<Plane[]>(() => [], []);
  const withCut = useMemo(() => [plane], [plane]);
  const mode = config.sections.find((s) => s.id === cut?.mode);
  if (mode && cut) {
    const n = { x: [-1, 0, 0], y: [0, -1, 0], z: [0, 0, -1] }[mode.axis] as [number, number, number];
    plane.normal.set(...n);
    plane.constant = cut.value; // keeps everything on the near side of `value`
  }

  /* ---------------------------------------------------------- camera */
  /** Views are framed for landscape; back the camera off on portrait screens. */
  const framed = useCallback((pos: [number, number, number], target: [number, number, number]) => {
    const el = root.current;
    const aspect = el ? el.clientWidth / Math.max(1, el.clientHeight) : 1.6;
    // portrait screens also get a wider lens (fov 50 instead of 38), which covers ~35% more
    const lens = window.innerWidth < window.innerHeight ? Math.tan((19 * Math.PI) / 180) / Math.tan((25 * Math.PI) / 180) : 1;
    const k = aspect >= 1.3 ? 1 : Math.max(1, Math.min(2.4, Math.pow(1.3 / aspect, 0.85)) * lens);
    return pos.map((p, i) => target[i] + (p - target[i]) * k) as [number, number, number];
  }, []);

  const flyTo = useCallback((id: string) => {
    const c = controls.current;
    const v = views.find((x) => x.id === id);
    if (!c || !v) return;
    leaveExplore();
    endGuideState();
    const cam = c.object;
    const d = reducedMotion() ? 0 : 1.4;
    const [px, py, pz] = framed(v.position, v.target);
    gsap.killTweensOf([cam.position, c.target]);
    gsap.to(cam.position, { x: px, y: py, z: pz, duration: d, ease: 'power2.inOut', onUpdate: () => c.update() });
    gsap.to(c.target, { x: v.target[0], y: v.target[1], z: v.target[2], duration: d, ease: 'power2.inOut' });
    setView(id);
  }, [views, framed]);

  const dolly = (factor: number) => {
    const c = controls.current;
    if (!c) return;
    const cam = c.object;
    const dir = cam.position.clone().sub(c.target);
    const len = Math.min(c.maxDistance, Math.max(c.minDistance, dir.length() * factor));
    dir.setLength(len);
    gsap.to(cam.position, { x: c.target.x + dir.x, y: c.target.y + dir.y, z: c.target.z + dir.z, duration: reducedMotion() ? 0 : 0.5, onUpdate: () => c.update() });
  };

  /* ------------------------------------------------- track ride (BGC) */
  const rideCurve = useMemo(
    () => (feature?.kind === 'ride' ? new CatmullRomCurve3(feature.path.map((p) => new Vector3(...p))) : null),
    [feature],
  );
  const placeOnRide = useCallback((t: number) => {
    const c = controls.current;
    if (!c || !rideCurve) return;
    const p = rideCurve.getPointAt(Math.min(1, Math.max(0, t)));
    const q = rideCurve.getPointAt(Math.min(1, t + 0.06));
    if (t >= 0.98) q.copy(p).add(rideCurve.getTangentAt(1).multiplyScalar(10));
    c.object.position.copy(p);
    c.target.copy(q);
    c.object.lookAt(q);
  }, [rideCurve]);
  const stopRide = useCallback((restore = true) => {
    rideTween.current?.kill();
    rideTween.current = null;
    setRiding(false);
    if (controls.current) controls.current.enabled = true;
    if (restore) flyTo(config.defaultView);
  }, [flyTo, config.defaultView]);
  const startRide = () => {
    const c = controls.current;
    if (!c || !rideCurve || feature?.kind !== 'ride') return;
    gsap.killTweensOf([c.object.position, c.target]);
    c.enabled = false;
    setRiding(true);
    setPanel(null);
    const s = { t: 0 };
    rideTween.current = gsap.to(s, { t: 1, duration: feature.duration, ease: 'sine.inOut', onUpdate: () => placeOnRide(s.t), onComplete: () => stopRide() });
  };
  const rideStop = (t: number) => {
    const c = controls.current;
    if (!c) return;
    c.enabled = false;
    setRiding(true);
    placeOnRide(t);
  };
  useEffect(() => () => { rideTween.current?.kill(); }, []);

  /* ------------------------------------------- walkthrough (Rio Verde) */
  // A sequence of slow camera drifts through the building, cutting from one corner to the next.
  const tour = config.tour;
  const shots = (glb && tour?.glbShots) || tour?.shots || [];
  const [tourAt, setTourAt] = useState<number | null>(null);
  const [tourPlaying, setTourPlaying] = useState(false);
  const tourTween = useRef<gsap.core.Tween | null>(null);
  const goShot = (i: number, play: boolean) => {
    const c = controls.current;
    if (!c || !tour) return;
    const shot = shots[i];
    tourTween.current?.kill();
    gsap.killTweensOf([c.object.position, c.target]);
    c.enabled = false;
    const cam = c.object;
    const mix = (a: number[], b: number[], t: number) => a.map((v, k) => v + (b[k] - v) * t) as [number, number, number];
    const place = (t: number) => {
      cam.position.set(...mix(shot.from.position, shot.to.position, t));
      c.target.set(...mix(shot.from.target, shot.to.target, t));
      cam.lookAt(c.target);
    };
    setTourAt(i);
    setPanel(null);
    if (reducedMotion()) { place(1); setTourPlaying(false); return; }
    const s = { t: 0 };
    place(0);
    setTourPlaying(play);
    tourTween.current = gsap.to(s, {
      t: 1, duration: shot.seconds ?? 7, ease: 'sine.inOut', onUpdate: () => place(s.t),
      onComplete: () => { if (i + 1 < shots.length) goShot(i + 1, true); else setTourPlaying(false); },
    });
    if (!play) tourTween.current.pause();
  };
  const startTour = (i = 0) => {
    if (feature?.kind === 'steps') setFeatureValue(steps.length - 1);
    setInteracting(true);
    goShot(i, true);
  };
  const toggleTourPlay = () => {
    const t = tourTween.current;
    if (!t || tourAt === null) return;
    if (t.progress() >= 1) { goShot(tourAt + 1 < (shots.length) ? tourAt + 1 : 0, true); return; }
    t.paused(tourPlaying);
    setTourPlaying(!tourPlaying);
  };
  const stopTour = useCallback(() => {
    tourTween.current?.kill();
    tourTween.current = null;
    setTourAt(null);
    setTourPlaying(false);
    if (controls.current) controls.current.enabled = true;
    flyTo(config.defaultView);
  }, [flyTo, config.defaultView]);
  useEffect(() => () => { tourTween.current?.kill(); }, []);
  const touring = tourAt !== null;

  /* ------------------------------------- free exploring (her own model) */
  // Walk anywhere in her model and the park, instead of following the walkthrough.
  const jumpTo = (id: string) => {
    const place = explore?.places.find((p) => p.id === id);
    const c = controls.current;
    if (!place || !c) return;
    gsap.killTweensOf([c.object.position, c.target]);
    c.enabled = false;
    endGuideState();
    setExploring(true);
    setActive(true);
    setInteracting(true);
    setPanel(null);
    setJump((j) => ({ place, n: (j?.n ?? 0) + 1 }));
    root.current?.focus({ preventScroll: true });
  };
  const stopExplore = useCallback(() => { flyTo(config.defaultView); }, [flyTo, config.defaultView]); // flyTo leaves explore mode
  /** On-screen pad: hold a button to keep moving. */
  const hold = (axis: 'forward' | 'strafe' | 'turn', value: number) => ({
    onPointerDown: (e: React.PointerEvent) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); exploreInput.current[axis] = value; },
    onPointerUp: () => { exploreInput.current[axis] = 0; },
    onPointerCancel: () => { exploreInput.current[axis] = 0; },
    onLostPointerCapture: () => { exploreInput.current[axis] = 0; },
  });

  /* ---------------------------------------- guided tour (her own model) */
  // The Go To stops in order; eased moves along routes checked clear of walls and trees.
  const guide = glb ? config.guide : undefined;
  const r3f = useRef<RootState | null>(null);
  const [guideOn, setGuideOn] = useState(false);
  const [guideTarget, setGuideTarget] = useState<TourTarget | null>(null);
  const [guideAt, setGuideAt] = useState(0);          // the stop shown and asked for
  const guideState = useRef({ moving: false, arrived: null as number | null, pending: null as number | null, at: 0 });
  const [fade, setFade] = useState<{ src: string; on: boolean } | null>(null);
  /** Cross-fade: hold the current picture over the canvas, change the view under it, then fade the picture out. */
  const crossfade = (apply: () => void) => {
    const st = r3f.current;
    if (st) {
      st.gl.render(st.scene, st.camera);
      setFade({ src: st.gl.domElement.toDataURL('image/jpeg', 0.85), on: true });
    }
    apply();
    window.setTimeout(() => setFade((f) => (f ? { ...f, on: false } : f)), 140);
  };
  function endGuideState() {
    setGuideOn(false);
    setGuideTarget(null);
    guideState.current = { moving: false, arrived: null, pending: null, at: 0 };
  }
  const goStop = (i: number) => {
    if (!guide) return;
    const g = guideState.current;
    const to = Math.max(0, Math.min(guide.stops.length - 1, i));
    g.at = to;
    setGuideAt(to);
    if (g.moving) { g.pending = to; return; }   // finish the move under way first: routes start at a stop
    if (g.arrived === to) return;
    const from = g.arrived;
    if (reducedMotion()) { crossfade(() => setGuideTarget((t) => ({ at: to, instant: true, from, n: (t?.n ?? 0) + 1 }))); return; }
    g.moving = true;
    setGuideTarget((t) => ({ at: to, instant: false, from, n: (t?.n ?? 0) + 1 }));
  };
  const goStopRef = useRef(goStop);
  goStopRef.current = goStop;
  const onGuideArrive = useCallback((i: number) => {
    const g = guideState.current;
    g.moving = false;
    g.arrived = i;
    const p = g.pending;
    g.pending = null;
    if (p !== null && p !== i) goStopRef.current(p);
  }, []);
  const onGuideSwipe = useCallback((dir: 1 | -1) => goStopRef.current(guideState.current.at + dir), []);
  const guidePose = useCallback((i: number) => {
    const st = guide!.stops[i];
    const pos = new Vector3(...(st.aerial ? framed(st.position, st.look) : st.position));
    const look = new Vector3(...st.look);
    // backing off for a portrait screen must not take the site past the camera's far plane (600 m)
    const MAX = 520;
    if (pos.distanceTo(look) > MAX) pos.sub(look).setLength(MAX).add(look);
    return { position: pos, look };
  }, [guide, framed]);
  const startGuide = () => {
    const c = controls.current;
    if (!guide || !c) return;
    const inside = exploring;   // from free walking, which may be indoors: cut to the first stop
    leaveExplore();
    gsap.killTweensOf([c.object.position, c.target]);
    setPanel(null);
    setActive(true);
    setInteracting(true);
    guideState.current = { moving: false, arrived: null, pending: null, at: 0 };
    setGuideAt(0);
    setGuideOn(true);
    if (reducedMotion() || inside) {
      crossfade(() => setGuideTarget({ at: 0, instant: true, from: null, n: 1 }));
    } else {
      guideState.current.moving = true;
      setGuideTarget({ at: 0, instant: false, from: 0, n: 1 });   // straight up from the orbit view to the whole site
    }
    root.current?.focus({ preventScroll: true });
  };
  /** Put the camera on a preset view at once (used under a cross-fade). */
  const placeView = (id: string) => {
    const c = controls.current, v = views.find((x) => x.id === id);
    if (!c || !v) return;
    c.object.position.set(...framed(v.position, v.target));
    c.target.set(...v.target);
    c.update();
    setView(id);
  };
  const stopGuide = useCallback(() => {
    const at = guideState.current.arrived;
    const outside = at === null || !!guide?.stops[at].aerial;
    if (outside) { flyTo(config.defaultView); return; }   // flyTo ends the tour
    // indoors or at eye level: cut back to the overview rather than fly through walls
    crossfade(() => { endGuideState(); if (controls.current) controls.current.enabled = true; placeView(config.defaultView); });
  }, [guide, flyTo, config.defaultView]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Keyboard orbit while the viewer is active: arrows rotate, +/- zoom. */
  const orbitBy = (dAzimuth: number, dPolar: number) => {
    const c = controls.current;
    if (!c) return;
    const offset = c.object.position.clone().sub(c.target);
    const sph = new Spherical().setFromVector3(offset);
    sph.theta += dAzimuth;
    sph.phi = Math.min(c.maxPolarAngle, Math.max(0.15, sph.phi + dPolar));
    offset.setFromSpherical(sph);
    c.object.position.copy(c.target).add(offset);
    c.update();
  };
  const onViewerKey = (e: React.KeyboardEvent) => {
    if (exploring) return; // walking keys are read by the explore controls
    if (guideOn) return; // the tour's keys are read on the page (below), so they work wherever focus is
    if (touring && tour) {
      if (e.key === 'ArrowRight' && tourAt! + 1 < shots.length) { goShot(tourAt! + 1, tourPlaying); e.preventDefault(); }
      if (e.key === 'ArrowLeft' && tourAt! > 0) { goShot(tourAt! - 1, tourPlaying); e.preventDefault(); }
      return;
    }
    if (!active || riding || zoom) return;
    if ((e.target as HTMLElement).closest('input, .viewer-panel')) return;
    const step = 0.12;
    switch (e.key) {
      case 'ArrowLeft': orbitBy(-step, 0); break;
      case 'ArrowRight': orbitBy(step, 0); break;
      case 'ArrowUp': orbitBy(0, -step * 0.6); break;
      case 'ArrowDown': orbitBy(0, step * 0.6); break;
      case '+': case '=': dolly(0.85); break;
      case '-': case '_': dolly(1.18); break;
      default: return;
    }
    setInteracting(true);
    e.preventDefault();
  };

  const onControls = useCallback((c: OrbitControlsImpl) => {
    controls.current = c;
    // ?debug3d exposes the camera controls for checking views from the browser console
    if (new URLSearchParams(window.location.search).has('debug3d')) (window as unknown as { __viewer: unknown }).__viewer = { controls: c };
    const start = views.find((v) => v.id === config.defaultView)!;
    c.object.position.set(...framed(start.position, start.target));
    c.update();
    let idle: number | undefined;
    c.addEventListener('start', () => { setInteracting(true); window.clearTimeout(idle); });
    c.addEventListener('end', () => { idle = window.setTimeout(() => setInteracting(false), 8000); });
  }, [config, views, framed]);

  /* ------------------------------------------------ information points */
  /** Choosing a point moves the camera to a view of it and highlights it. */
  const selectInfo = useCallback((id: string) => {
    const p = infoPoints.find((x) => x.id === id);
    const c = controls.current;
    setSelectedInfo(id);
    setPanel(null);
    if (!p || !c) return;
    leaveExplore();
    endGuideState();
    const v = p.view ?? { position: [p.position[0] + 12, p.position[1] + 9, p.position[2] + 12] as [number, number, number], target: p.position };
    const d = reducedMotion() ? 0 : 1.4;
    const [px, py, pz] = framed(v.position, v.target);
    setInteracting(true);
    gsap.killTweensOf([c.object.position, c.target]);
    gsap.to(c.object.position, { x: px, y: py, z: pz, duration: d, ease: 'power2.inOut', onUpdate: () => c.update() });
    gsap.to(c.target, { x: v.target[0], y: v.target[1], z: v.target[2], duration: d, ease: 'power2.inOut' });
    setView('');
  }, [infoPoints, framed]);

  /* ----------------------------------------- activation / scroll trap */
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (zoom) return;
      if (root.current && !root.current.contains(e.target as Node)) setActive(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (guideOn && !zoom && !(e.target as HTMLElement).closest?.('input, select, textarea')) {
        const step = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
        if (step) { goStopRef.current(guideState.current.at + step); e.preventDefault(); return; }
      }
      if (e.key !== 'Escape' || zoom) return;
      if (guideOn) stopGuide();
      else if (exploring) stopExplore();
      else if (touring) stopTour();
      else if (riding) stopRide();
      else if (panel) setPanel(null);
      else if (active) setActive(false);
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [active, panel, zoom, riding, stopRide, touring, stopTour, exploring, stopExplore, guideOn, stopGuide]);

  // Opened with the keyboard: the button that opened it is gone, so take focus.
  useEffect(() => {
    if (document.activeElement === document.body) root.current?.focus({ preventScroll: true });
  }, []);

  // Pause rendering when the viewer is scrolled out of sight.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.02 });
    if (root.current) io.observe(root.current);
    return () => io.disconnect();
  }, []);

  /* ---------------------------------------------------------- panels */
  const toggle = (p: PanelId) => setPanel((cur) => (cur === p ? null : p));
  const drawings = project.sections
    .flatMap((s) => s.images)
    .filter((i) => i.kind === 'drawing' || (i.kind === 'diagram' && project.sections.some((s) => s.id !== 'site' && s.images.includes(i))));
  const info = infoPoints.find((p) => p.id === selectedInfo);
  const currentFinish = finishes.find((f) => f.id === finish) ?? finishes[0];
  const tools: { id: PanelId; label: string; icon: ReactNode }[] = [
    { id: 'views', label: 'Preset views', icon: <Cube /> },
    ...(project.tools.includes('section') && config.sections.length ? [{ id: 'section' as const, label: 'Section cut', icon: <Slice /> }] : []),
    ...(finishes.length > 1 ? [{ id: 'materials' as const, label: 'Materials and clay mode', icon: <Swatch /> }] : []),
    ...(drawings.length ? [{ id: 'drawings' as const, label: 'Drawings', icon: <Sheets /> }] : []),
    ...(infoPoints.length ? [{ id: 'info' as const, label: 'Information points', icon: <Info /> }] : []),
    ...(explore ? [{ id: 'explore' as const, label: 'Explore', icon: <Walk /> }]
      : tour ? [{ id: 'tour' as const, label: tour.label, icon: <Film /> }] : []),
    ...(feature && (!glb || feature.kind === 'ride') ? [{ id: 'feature' as const, label: feature.label, icon: feature.kind === 'steps' ? <Steps /> : feature.kind === 'modules' ? <Explode /> : <Track /> }] : []),
  ];

  return (
    <div
      ref={root}
      className={`viewer${active ? ' is-active' : ''}`}
      tabIndex={-1}
      onKeyDown={onViewerKey}
      onPointerDown={(e) => { if ((e.target as HTMLElement).tagName === 'CANVAS') setActive(true); }}
      role="region"
      aria-label={`3D ${glb ? 'model' : 'simplified massing model'} of ${project.title}`}
    >
      <Canvas
        className="viewer__canvas"
        shadows
        dpr={quality === 'high' ? [1, 2] : [1, 1.5]}
        frameloop={visible ? 'always' : 'never'}
        camera={{ fov: window.innerWidth < window.innerHeight ? 50 : 38, near: 0.2, far: 600 }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMappingExposure: 0.95 }}
        onCreated={(st) => { r3f.current = st; setReady(true); }}
      >
        <Scene
          config={config}
          views={views}
          infoPoints={infoPoints}
          finish={finish}
          clippingPlanes={cut ? withCut : none}
          glb={glb}
          showInfo={showInfo}
          selectedInfo={selectedInfo}
          onSelectInfo={selectInfo}
          active={active}
          touchOnly={touchOnly}
          autoOrbit={orbitOn && !interacting && !active && !cut && !riding && !touring && !exploring && !guideOn}
          locked={riding || touring || exploring || guideOn}
          explore={exploring ? { input: exploreInput, jump, ghost, doors: explore?.doors ?? [], onReady: () => setExploreReady(true) } : null}
          feature={featureValue}
          quality={quality}
          onControls={onControls}
        />
        {guideOn && guide && guideTarget && (
          <TourRig data={guide} target={guideTarget} pose={guidePose} onArrive={onGuideArrive} onSwipe={onGuideSwipe} />
        )}
        {/* soft contact shading for the realistic finish, on capable devices only */}
        {finish !== 'clay' && quality === 'high' && !cut && (
          <EffectComposer multisampling={4}>
            <N8AO aoRadius={1.6} distanceFalloff={0.6} intensity={2.2} quality="medium" halfRes />
          </EffectComposer>
        )}
      </Canvas>
      {fade && (
        <img className={`viewer__fade${fade.on ? ' is-on' : ''}`} src={fade.src} alt="" aria-hidden="true"
          onTransitionEnd={() => { if (!fade.on) setFade(null); }} />
      )}
      {!ready && <div className="viewer__loading" role="status">Loading 3D model…</div>}
      <Loader />

      {/* toolbar */}
      <div className="viewer__top">
        {extraControls}
        <div className="viewer__toolbar" role="toolbar" aria-label="3D viewer tools">
          {tools.map((t) => (
            <button
              key={t.id}
              className={`tool${panel === t.id || (t.id === 'info' && showInfo) || (t.id === 'section' && cut) ? ' is-on' : ''}`}
              aria-label={t.label}
              title={t.label}
              aria-expanded={panel === t.id}
              aria-controls={`viewer-panel-${t.id}`}
              onClick={() => toggle(t.id)}
            >
              {t.icon}
            </button>
          ))}
          <button
            className="tool"
            aria-label={orbitOn ? 'Pause automatic orbit' : 'Resume automatic orbit'}
            title={orbitOn ? 'Pause automatic orbit' : 'Resume automatic orbit'}
            aria-pressed={!orbitOn}
            onClick={() => setOrbitOn((o) => !o)}
          >
            {orbitOn ? <Pause /> : <Play />}
          </button>
        </div>
        {guideOn && (
          <button className="viewer__exit" onClick={stopGuide}>
            <Stop /> End tour <span className="viewer__kbd">Esc</span>
          </button>
        )}
        {exploring && (
          <button className="viewer__exit" onClick={stopExplore}>
            <Stop /> End exploring <span className="viewer__kbd">Esc</span>
          </button>
        )}
        {touring && (
          <button className="viewer__exit" onClick={stopTour}>
            <Stop /> End walkthrough <span className="viewer__kbd">Esc</span>
          </button>
        )}
        {riding && (
          <button className="viewer__exit" onClick={() => stopRide()}>
            <Stop /> Stop ride <span className="viewer__kbd">Esc</span>
          </button>
        )}
        {active && !riding && !touring && !exploring && !guideOn && (
          <button className="viewer__exit" onClick={() => setActive(false)}>
            <Exit /> Exit 3D <span className="viewer__kbd">Esc</span>
          </button>
        )}
      </div>

      {/* panels */}
      {panel === 'views' && (
        <div className="viewer-panel" id="viewer-panel-views" role="group" aria-label="Preset views">
          <p className="viewer-panel__title">Views</p>
          <div className="seg">
            {views.filter((v) => !v.id.startsWith('section')).map((v) => (
              <button key={v.id} className={view === v.id ? 'is-on' : ''} aria-pressed={view === v.id} onClick={() => flyTo(v.id)}>{v.label}</button>
            ))}
          </div>
        </div>
      )}

      {panel === 'section' && (
        <div className="viewer-panel" id="viewer-panel-section" role="group" aria-label="Section cut">
          <p className="viewer-panel__title">Section cut</p>
          <div className="seg seg--stack">
            <button className={!cut ? 'is-on' : ''} aria-pressed={!cut} onClick={() => setCut(null)}>Off</button>
            {config.sections.map((s) => (
              <button
                key={s.id}
                className={cut?.mode === s.id ? 'is-on' : ''}
                aria-pressed={cut?.mode === s.id}
                onClick={() => { setCut({ mode: s.id, value: s.initial }); flyTo(s.view); }}
              >
                {s.label}
              </button>
            ))}
          </div>
          {mode && cut && (
            <label className="viewer-panel__range">
              <span>Cut position</span>
              <input
                type="range"
                min={mode.min}
                max={mode.max}
                step={0.05}
                value={cut.value}
                onChange={(e) => setCut({ mode: mode.id, value: Number(e.target.value) })}
                aria-valuetext={`${Math.round(((cut.value - mode.min) / (mode.max - mode.min)) * 100)}% through the building`}
              />
            </label>
          )}
          <p className="viewer-panel__note">Cuts the simplified massing model to show its rooms and the double-height living area.</p>
        </div>
      )}

      {panel === 'materials' && (
        <div className="viewer-panel" id="viewer-panel-materials" role="group" aria-label="Materials">
          <p className="viewer-panel__title">Finishes</p>
          <div className="seg seg--stack">
            {finishes.filter((f) => f.original).map((f) => (
              <button key={f.id} className={finish === f.id ? 'is-on' : ''} aria-pressed={finish === f.id} onClick={() => setFinish(f.id)}>{f.label}</button>
            ))}
          </div>
          {finishes.some((f) => !f.original) && (
            <>
              <p className="viewer-panel__title viewer-panel__title--study">Material study <span>not part of her design</span></p>
              <div className="seg seg--stack">
                {finishes.filter((f) => !f.original).map((f) => (
                  <button key={f.id} className={finish === f.id ? 'is-on' : ''} aria-pressed={finish === f.id} onClick={() => setFinish(f.id)}>{f.label}</button>
                ))}
              </div>
            </>
          )}
          {currentFinish.note && <p className="viewer-panel__note">{currentFinish.note}</p>}
        </div>
      )}

      {panel === 'drawings' && (
        <div className="viewer-panel viewer-panel--wide" id="viewer-panel-drawings" role="group" aria-label="Drawings">
          <p className="viewer-panel__title">Drawings</p>
          <ul className="viewer-drawings">
            {drawings.map((d, i) => (
              <li key={d.id}>
                <button onClick={() => setZoom({ items: drawings, index: i })} aria-label={`Open drawing: ${d.caption ?? d.alt}`}>
                  <Picture image={d} sizes="9rem" />
                  <span>{(d.caption ?? d.alt).split(',')[0]}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {panel === 'feature' && feature && (
        <div className="viewer-panel" id="viewer-panel-feature" role="group" aria-label={feature.label}>
          <p className="viewer-panel__title">{feature.label}</p>
          {feature.kind === 'steps' && (
            <>
              <div className="seg" role="radiogroup" aria-label="Massing step">
                {steps.map((st, i) => (
                  <button key={st.label} role="radio" aria-checked={featureValue === i} className={featureValue === i ? 'is-on' : ''}
                    onClick={() => { setFeatureValue(i); flyTo(feature.view); }}>
                    {i + 1}. {st.label}
                  </button>
                ))}
              </div>
              <p className="viewer-panel__quote">{steps[featureValue]?.text}</p>
              <p className="viewer-panel__note">{feature.source}</p>
            </>
          )}
          {feature.kind === 'modules' && (
            <>
              <div className="seg">
                <button className={featureValue === 0 ? 'is-on' : ''} aria-pressed={featureValue === 0} onClick={() => setFeatureValue(0)}>Assembled</button>
                <button className={featureValue === 1 ? 'is-on' : ''} aria-pressed={featureValue === 1} onClick={() => { setFeatureValue(1); flyTo(feature.view); }}>Separated</button>
              </div>
              <p className="viewer-panel__note">{feature.note}</p>
            </>
          )}
          {feature.kind === 'ride' && (
            <>
              {reducedMotion() ? (
                <div className="seg seg--stack">
                  {feature.stops.map((st) => <button key={st.label} onClick={() => rideStop(st.t)}>{st.label}</button>)}
                </div>
              ) : (
                <button className="btn btn--solid viewer-panel__cta" onClick={startRide}><Play /> Ride along the track</button>
              )}
              <p className="viewer-panel__note">{feature.note}</p>
            </>
          )}
        </div>
      )}

      {panel === 'explore' && explore && (
        <div className="viewer-panel" id="viewer-panel-explore" role="group" aria-label="Explore">
          <p className="viewer-panel__title">Explore</p>
          {guide && (
            <button className="btn btn--solid viewer-panel__cta" onClick={startGuide}><Play /> Take the tour</button>
          )}
          {!exploring && (
            <button className={`btn ${guide ? 'viewer-panel__cta--second' : 'btn--solid'} viewer-panel__cta`} onClick={() => jumpTo(explore.start)}><Walk /> Walk freely</button>
          )}
          <p className="viewer-panel__sub">Go to</p>
          <p className="viewer-panel__group">In the building</p>
          <ul className="viewer-tour-list viewer-tour-list--plain">
            {explore.places.filter((p) => p.group === 'building').map((p) => (
              <li key={p.id}><button onClick={() => jumpTo(p.id)}>{p.label}</button></li>
            ))}
          </ul>
          <p className="viewer-panel__group">In the park</p>
          <ul className="viewer-tour-list viewer-tour-list--plain">
            {explore.places.filter((p) => p.group === 'park').map((p) => (
              <li key={p.id}><button onClick={() => jumpTo(p.id)}>{p.label}</button></li>
            ))}
          </ul>
          <p className="viewer-panel__note">{explore.note}</p>
        </div>
      )}

      {panel === 'tour' && tour && (
        <div className="viewer-panel" id="viewer-panel-tour" role="group" aria-label={tour.label}>
          <p className="viewer-panel__title">{tour.label}</p>
          {!reducedMotion() && (
            <button className="btn btn--solid viewer-panel__cta" onClick={() => startTour(0)}><Play /> Start walkthrough</button>
          )}
          <ul className="viewer-tour-list">
            {shots.map((s, i) => (
              <li key={s.id}><button onClick={() => { setInteracting(true); goShot(i, false); }}>{s.label}</button></li>
            ))}
          </ul>
          <p className="viewer-panel__note">{glb && tour.glbNote ? tour.glbNote : tour.note}</p>
        </div>
      )}

      {panel === 'info' && (
        <div className="viewer-panel" id="viewer-panel-info" role="group" aria-label="Information points">
          <p className="viewer-panel__title">Information points</p>
          <label className="switch">
            <input type="checkbox" checked={showInfo} onChange={(e) => { setShowInfo(e.target.checked); if (!e.target.checked) setSelectedInfo(null); }} />
            <span>Show points on the model</span>
          </label>
          {showInfo && (
            <ul className="viewer-info-list">
              {infoPoints.map((p) => (
                <li key={p.id}><button onClick={() => selectInfo(p.id)}>{p.title}{p.value ? ` · ${p.value}` : ''}</button></li>
              ))}
            </ul>
          )}
          <p className="viewer-panel__note">Labels and values are as printed on her drawings.</p>
        </div>
      )}

      {info && showInfo && (
        <div className="viewer-card" role="dialog" aria-label={info.title}>
          <button className="viewer-card__close" onClick={() => setSelectedInfo(null)} aria-label="Close information"><Close /></button>
          <p className="viewer-card__title">{info.title}</p>
          {info.value && <p className="viewer-card__value">{info.value}</p>}
          <p className="viewer-card__source">{info.source}</p>
        </div>
      )}

      {/* bottom: label + activation hint + zoom buttons */}
      <div className="viewer__bottom">
        {!glb && (
          <details className="viewer__label">
            <summary>Simplified massing model</summary>
            <p>{config.massingNote} It is not her finished design; her own render and drawings are on this page.</p>
          </details>
        )}
        {touring && tour && (
          <div className="viewer-tour" role="group" aria-label="Walkthrough">
            <div className="viewer-tour__text" aria-live="polite">
              <p className="viewer-tour__count">{String(tourAt! + 1).padStart(2, '0')} / {String(shots.length).padStart(2, '0')}</p>
              <p className="viewer-tour__label">{shots[tourAt!].label}</p>
              <p className="viewer-tour__source">{shots[tourAt!].source}</p>
            </div>
            <div className="viewer-tour__controls">
              <button className="tool" onClick={() => goShot(tourAt! - 1, tourPlaying)} disabled={tourAt === 0} aria-label="Previous place"><Prev /></button>
              {!reducedMotion() && (
                <button className="tool" onClick={toggleTourPlay} aria-label={tourPlaying ? 'Pause walkthrough' : 'Play walkthrough'}>{tourPlaying ? <Pause /> : <Play />}</button>
              )}
              <button className="tool" onClick={() => goShot(tourAt! + 1, tourPlaying)} disabled={tourAt === shots.length - 1} aria-label="Next place"><Next /></button>
            </div>
          </div>
        )}
        {!currentFinish.original && (
          <p className="viewer__study" role="status">Material study · not part of her design</p>
        )}
        {guideOn && guide && (
          <GuideCard stops={guide.stops} at={guideAt} touch={touchOnly} onGo={goStop} />
        )}
        {exploring && explore && (
          <div className="viewer-explore" role="group" aria-label="Exploring">
            <div className="viewer-tour__text" aria-live="polite">
              <p className="viewer-tour__count">{exploreReady ? 'Exploring' : 'Preparing walls and floors…'}</p>
              <p className="viewer-tour__label">{jump?.place.label ?? 'Her model'}</p>
              <p className="viewer-explore__help">
                {touchOnly
                  ? 'Hold ↑ ↓ to walk and ← → to turn · drag to look round · Run to go faster · the ghost button walks through walls · Esc or End exploring to stop.'
                  : 'W / S or ↑ ↓ walk · A / D step sideways · Q / E or ← → turn · drag to look round · Shift runs · the ghost button walks through walls · Esc stops.'}
              </p>
            </div>
            <div className="viewer-explore__pad">
              <button className="tool" aria-label="Turn left" title="Turn left" {...hold('turn', 1)}><ArrowLeft /></button>
              <button className="tool" aria-label="Walk forward" title="Walk forward" {...hold('forward', 1)}><ArrowUp /></button>
              <button className="tool" aria-label="Walk back" title="Walk back" {...hold('forward', -1)}><ArrowDown /></button>
              <button className="tool" aria-label="Turn right" title="Turn right" {...hold('turn', -1)}><ArrowRight /></button>
              <button className={`tool tool--text${running ? ' is-on' : ''}`} aria-pressed={running} title="Run"
                onClick={() => { exploreInput.current.run = !running; setRunning(!running); }}>Run</button>
              <button className={`tool${ghost ? ' is-on' : ''}`} aria-pressed={ghost} aria-label="Walk through walls" title="Walk through walls"
                onClick={() => setGhost((g) => !g)}><Ghost /></button>
              <button className="tool" aria-label="Reset position" title="Reset position: back to the start of this place"
                onClick={() => setJump((j) => (j ? { place: j.place, n: j.n + 1 } : j))}><Reset /></button>
            </div>
          </div>
        )}
        {!guideOn && !touring && !exploring && guide && (
          <button className="viewer__cta" onClick={startGuide}><Play /> Take the tour</button>
        )}
        {touring || exploring || guideOn ? null : active ? (
          <div className="viewer__zoom" role="group" aria-label="Zoom">
            <span className="viewer__keys" aria-hidden="true">Arrow keys rotate · + / − zoom</span>
            <button className="tool" onClick={() => dolly(0.8)} aria-label="Zoom in"><Plus /></button>
            <button className="tool" onClick={() => dolly(1.25)} aria-label="Zoom out"><Minus /></button>
          </div>
        ) : (
          <button className="viewer__hint" onClick={() => { setActive(true); root.current?.focus({ preventScroll: true }); }}>
            {touchOnly ? 'Tap to explore the model' : 'Drag to rotate · click to zoom'}
          </button>
        )}
      </div>

      {zoom && (
        <ZoomViewer items={zoom.items} index={zoom.index} onIndex={(index) => setZoom({ ...zoom, index })} onClose={() => setZoom(null)} />
      )}
    </div>
  );
}

/** The tour's caption and controls: count, stop name, her words for it, Back / Next and a dot per stop. Swipe it sideways to move. */
function GuideCard({ stops, at, touch, onGo }: { stops: { label: string; caption: string }[]; at: number; touch: boolean; onGo: (i: number) => void }) {
  const flick = useRef<{ x: number; y: number; t: number } | null>(null);
  const stop = stops[at];
  return (
    <div
      className="viewer-guide"
      role="group"
      aria-label="Guided tour"
      onPointerDown={(e) => { flick.current = { x: e.clientX, y: e.clientY, t: performance.now() }; }}
      onPointerUp={(e) => {
        const f = flick.current; flick.current = null;
        if (!f || (e.target as HTMLElement).closest('button')) return;
        const dx = e.clientX - f.x, dy = e.clientY - f.y;
        if (performance.now() - f.t < 450 && Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) onGo(at + (dx < 0 ? 1 : -1));
      }}
    >
      <div className="viewer-guide__text" aria-live="polite">
        <p className="viewer-tour__count">{String(at + 1).padStart(2, '0')} / {String(stops.length).padStart(2, '0')}</p>
        <p className="viewer-guide__label">{stop.label}</p>
        <p className="viewer-guide__caption">{stop.caption}</p>
      </div>
      <div className="viewer-guide__nav">
        <button className="tool" onClick={() => onGo(at - 1)} disabled={at === 0} aria-label="Back: previous stop"><Prev /></button>
        <ol className="viewer-guide__dots" aria-label="Stops">
          {stops.map((s, i) => (
            <li key={s.label}>
              <button className={i === at ? 'is-on' : ''} aria-current={i === at ? 'step' : undefined} aria-label={`Stop ${i + 1}: ${s.label}`} title={s.label} onClick={() => onGo(i)} />
            </li>
          ))}
        </ol>
        <button className="tool" onClick={() => onGo(at + 1)} disabled={at === stops.length - 1} aria-label="Next stop"><Next /></button>
      </div>
      <p className="viewer-guide__help">{touch ? 'Drag to look round · swipe for the next stop' : 'Drag to look round · ← → next and back · Esc ends the tour'}</p>
    </div>
  );
}
