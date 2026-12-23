import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Canvas, type RootState } from '@react-three/fiber';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { CatmullRomCurve3, NeutralToneMapping, Plane, Spherical, Vector3 } from 'three';
import gsap from 'gsap';
import type { Project } from '../content/types';
import type { Vec3, ViewerConfig, WalkPlace } from './types';
import { Scene } from './Scene';
import type { Quality } from './shared';
import { loadModel, type Model } from './model';
import { Walk, type WalkInput } from './Walk';
import { TourRig, type TourTarget } from './TourRig';
import { ModelLoading } from '../components/ModelLoading';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Close, Cube, Exit, Explode, Info, Minus, Play, Plus, Slice, Stop, Swatch, Track, Walk as WalkIcon } from '../components/Icons';
import './viewer.css';

type PanelId = 'views' | 'section' | 'finish' | 'info' | 'modules' | 'ride' | 'walk';
type Mode = 'orbit' | 'walk' | 'tour' | 'ride';

interface Props {
  project: Project;
  config: ViewerConfig;
  /** The Render / 3D switch. */
  heroSwitch?: ReactNode;
  onExit: () => void;
}

/** What was chosen on each project, kept while the site stays open. */
const visit = new Map<string, { finish: string; points: boolean; apart: number }>();

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = () => window.matchMedia('(pointer: coarse)').matches;
const isPhone = () => window.innerWidth <= 700;

export default function Viewer({ project, config, heroSwitch, onExit }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const panelEl = useRef<HTMLDivElement>(null);
  const pointLayer = useRef<HTMLDivElement>(null);
  const controls = useRef<OrbitControlsImpl | null>(null);
  const r3f = useRef<RootState | null>(null);
  const kept = visit.get(config.slug);

  const [created, setCreated] = useState(false);
  const [model, setModel] = useState<Model | null>(null);
  const [share, setShare] = useState(0);
  const [failed, setFailed] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const [active, setActive] = useState(true);          // the wheel zooms the model until you click elsewhere on the page
  const [touched, setTouched] = useState(false);       // first interaction: the model stops turning for good
  const [panel, setPanel] = useState<PanelId | null>(null);
  const [sheet, setSheet] = useState(0);
  const [mode, setMode] = useState<Mode>('orbit');
  const [view, setView] = useState<string | null>(config.views[0].id);
  const [finish, setFinish] = useState(kept?.finish ?? config.finishes?.[0].id ?? '');
  const [apart, setApart] = useState(kept?.apart ?? 0);
  const [points, setPoints] = useState(kept?.points ?? !!config.sections);
  const [picked, setPicked] = useState<string | null>(null);
  const [cut, setCut] = useState<{ id: string; value: number } | null>(null);
  const touch = useMemo(coarse, []);
  const quality: Quality = useMemo(() => (touch || window.innerWidth < 768 ? 'low' : 'high'), [touch]);
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.75));
  const onSlow = useCallback(() => setDpr((d) => Math.max(0.75, d - 0.25)), []);
  const ready = created && (!config.model || !!model);

  useEffect(() => { visit.set(config.slug, { finish, points, apart }); }, [config.slug, finish, points, apart]);
  useEffect(() => {
    if (!config.model) return;
    let live = true;
    loadModel(config.model, (p) => { if (live) setShare(p); }).then((m) => { if (live) setModel(m); }, () => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [config.model]);
  if (failed) throw new Error('The 3D model could not be loaded');   // the hero shows the render instead

  /* ---------------------------------------------------- section plane */
  const section = config.sections?.find((s) => s.id === cut?.id);
  const planes = useMemo(() => {
    if (!section || !cut) return [];
    const n: Vec3 = section.axis === 'x' ? [-1, 0, 0] : section.axis === 'y' ? [0, -1, 0] : [0, 0, -1];
    return [new Plane(new Vector3(...n), cut.value)];   // keeps everything on the near side of `value`
  }, [section, cut]);

  /* ---------------------------------------------------------- camera */
  const covered = useMemo(() => ({ top: 68, bottom: sheet }), [sheet]);
  /** Views inside the model, a few metres from what they show. */
  const indoors = useCallback((pos: Vec3, target: Vec3) => !!config.walk && new Vector3(...pos).distanceTo(new Vector3(...target)) < 8.5, [config]);
  /** Views are framed for a landscape screen; back the camera off on portrait ones and for the header. */
  const framed = useCallback((pos: Vec3, target: Vec3): Vec3 => {
    if (indoors(pos, target)) return pos;   // backing off would go through a wall
    const el = root.current, w = el?.clientWidth ?? 1600, h = el?.clientHeight ?? 900, free = Math.max(200, h - 68);
    const lens = window.innerWidth < window.innerHeight ? Math.tan((19 * Math.PI) / 180) / Math.tan((25 * Math.PI) / 180) : 1;
    const aspect = w / h;
    const k = aspect >= 1.3 ? h / free : Math.max(1, Math.min(2.4, Math.pow(1.3 / aspect, 0.85)) * lens);
    return pos.map((p, i) => target[i] + (p - target[i]) * k) as Vec3;
  }, [indoors]);

  const flight = useRef<gsap.core.Tween | null>(null);
  /** Move the camera on an arc round the model, so it never passes through it. */
  const fly = useCallback((position: Vec3, target: Vec3) => {
    const c = controls.current;
    if (!c) return;
    flight.current?.kill();
    setTouched(true);
    const t0 = c.target.clone(), t1 = new Vector3(...target);
    const a = new Spherical().setFromVector3(c.object.position.clone().sub(t0)), b = new Spherical().setFromVector3(new Vector3(...position).sub(t1));
    if (a.phi < 0.02) a.theta = b.theta;
    let turn = b.theta - a.theta;
    if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
    const now = new Spherical(), s = { t: 0 };
    const place = () => {
      const t = s.t;
      now.set(a.radius * Math.pow(b.radius / a.radius, t), a.phi + (b.phi - a.phi) * t, a.theta + turn * t);
      c.target.lerpVectors(t0, t1, t);
      c.object.position.setFromSpherical(now).add(c.target);
      c.update();
      r3f.current?.invalidate();
    };
    if (reducedMotion()) { s.t = 1; place(); return; }
    flight.current = gsap.to(s, { t: 1, duration: 1.4, ease: 'power2.inOut', onUpdate: place });
  }, []);

  const [fade, setFade] = useState<{ src: string; on: boolean } | null>(null);
  /** Hold the current picture over the canvas, change the view under it, then fade the picture out. */
  const crossfade = useCallback((apply: () => void) => {
    const st = r3f.current;
    if (st) { st.gl.render(st.scene, st.camera); setFade({ src: st.gl.domElement.toDataURL('image/jpeg', 0.8), on: true }); }
    apply();
    window.setTimeout(() => setFade((f) => (f ? { ...f, on: false } : f)), 160);
  }, []);
  const jump = useCallback((position: Vec3, target: Vec3) => {
    const c = controls.current;
    if (!c) return;
    flight.current?.kill();
    c.object.position.set(...position); c.target.set(...target); c.update();
    r3f.current?.invalidate();
  }, []);

  /** Leave the tour, walk or ride and go to a view: by air when outside, by cross-fade when indoors. */
  const wasNear = useRef(false);
  const goTo = useCallback((position: Vec3, target: Vec3, id: string | null, cutTo = false) => {
    const p = framed(position, target);
    const ground = mode === 'walk' || (mode === 'tour' && controls.current && controls.current.object.position.y < 12);
    const near = indoors(position, target);
    if (controls.current) controls.current.minDistance = near ? 2 : config.minDistance;
    setMode('orbit');
    setTouched(true);
    if (ground || cutTo || near || wasNear.current) crossfade(() => jump(p, target)); else fly(p, target);
    wasNear.current = near;
    setView(id);
  }, [config, indoors, framed, mode, crossfade, jump, fly]);
  const showView = useCallback((id: string) => { const v = config.views.find((x) => x.id === id) ?? config.views[0]; goTo(v.position, v.target, v.id); }, [config, goTo]);
  const home = config.views[0].id;

  const zoomBy = (factor: number) => {
    const c = controls.current;
    if (!c) return;
    const off = c.object.position.clone().sub(c.target), len = Math.min(c.maxDistance, Math.max(c.minDistance, off.length() * factor));
    off.setLength(len).add(c.target);
    fly(off.toArray() as Vec3, c.target.toArray() as Vec3);
    setView(null);
  };
  const orbitBy = (dTheta: number, dPhi: number) => {
    const c = controls.current;
    if (!c) return;
    flight.current?.kill();
    const s = new Spherical().setFromVector3(c.object.position.clone().sub(c.target));
    s.theta += dTheta; s.phi = Math.min(c.maxPolarAngle, Math.max(0.15, s.phi + dPhi));
    c.object.position.setFromSpherical(s).add(c.target);
    c.update();
    setTouched(true); setView(null);
  };

  const onControls = useCallback((c: OrbitControlsImpl) => {
    controls.current = c;
    if (new URLSearchParams(window.location.search).has('debug3d')) (window as unknown as { __viewer: unknown }).__viewer = { controls: c, invalidate: () => r3f.current?.invalidate(), state: () => r3f.current };
    const v = config.views[0];
    c.object.position.set(...framed(v.position, v.target));
    c.update();
    // dragging or zooming by hand stops the turning for good, and the camera is then no longer on a preset view
    let held = false, from = new Vector3();
    c.addEventListener('start', () => { held = true; from = c.object.position.clone(); flight.current?.kill(); setTouched(true); });
    c.addEventListener('change', () => { if (held && c.object.position.distanceTo(from) > 0.02) setView(null); });
    c.addEventListener('end', () => { held = false; });
  }, [config, framed]);

  /* ------------------------------------------------------- track ride */
  const ride = config.ride;
  const rideCurve = useMemo(() => (ride ? new CatmullRomCurve3(ride.path.map((p) => new Vector3(...p))) : null), [ride]);
  const onTrack = (t: number) => {
    const c = controls.current;
    if (!c || !rideCurve) return;
    const p = rideCurve.getPointAt(Math.min(1, t)), q = rideCurve.getPointAt(Math.min(1, t + 0.06));
    if (t >= 0.94) q.copy(p).add(rideCurve.getTangentAt(1).multiplyScalar(10));
    c.object.position.copy(p); c.target.copy(q); c.object.lookAt(q);
    r3f.current?.invalidate();
  };
  const startRide = (stop?: number) => {
    if (!ride) return;
    flight.current?.kill();
    setMode('ride'); setPanel(null); setTouched(true); setView(null);
    if (stop !== undefined) { onTrack(stop); return; }
    const s = { t: 0 };
    flight.current = gsap.to(s, { t: 1, duration: ride.seconds, ease: 'sine.inOut', onUpdate: () => onTrack(s.t), onComplete: () => leaveRef.current() });
  };
  useEffect(() => () => { flight.current?.kill(); }, []);

  /* ------------------------------------------------------------- walk */
  const walk = model ? config.walk : undefined;
  const walkInput = useRef<WalkInput>({ forward: 0, turn: 0 });
  const [walkStart, setWalkStart] = useState<{ place: WalkPlace; n: number } | null>(null);
  const [place, setPlace] = useState('');
  const walkFrom = (p: WalkPlace) => {
    flight.current?.kill();
    Object.assign(walkInput.current, { forward: 0, turn: 0 });
    crossfade(() => { setMode('walk'); setWalkStart((w) => ({ place: p, n: (w?.n ?? 0) + 1 })); });
    setTouched(true); setPanel(null); setPicked(null); setView(null); setPlace('');
    root.current?.focus({ preventScroll: true });
  };
  /** On-screen pad: hold a button to keep moving. */
  const hold = (axis: keyof WalkInput, value: number) => {
    const stop = () => { walkInput.current[axis] = 0; };
    return {
      onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); walkInput.current[axis] = value; r3f.current?.invalidate(); },
      onPointerUp: stop, onPointerCancel: stop, onLostPointerCapture: stop,
    };
  };

  /* ----------------------------------------------------- guided tour */
  const guide = model ? config.guide : undefined;
  const [tourTarget, setTourTarget] = useState<TourTarget | null>(null);
  const [stop, setStop] = useState(0);
  const tour = useRef({ moving: false, arrived: null as number | null, pending: null as number | null, at: 0 });
  const goStop = (i: number) => {
    if (!guide) return;
    const g = tour.current, to = Math.max(0, Math.min(guide.stops.length - 1, i));
    g.at = to;
    setStop(to);
    if (g.moving) { g.pending = to; return; }   // finish the move under way first: routes start at a stop
    if (g.arrived === to) return;
    const from = g.arrived;
    if (reducedMotion()) { crossfade(() => setTourTarget((t) => ({ at: to, instant: true, from, n: (t?.n ?? 0) + 1 }))); return; }
    g.moving = true;
    setTourTarget((t) => ({ at: to, instant: false, from, n: (t?.n ?? 0) + 1 }));
  };
  const goStopRef = useRef(goStop);
  goStopRef.current = goStop;
  const onArrive = useCallback((i: number) => {
    const g = tour.current, p = g.pending;
    g.moving = false; g.arrived = i; g.pending = null;
    if (p !== null && p !== i) goStopRef.current(p);
  }, []);
  const onSwipe = useCallback((dir: 1 | -1) => goStopRef.current(tour.current.at + dir), []);
  const pose = useCallback((i: number) => {
    const s = guide!.stops[i];
    return { position: new Vector3(...(s.aerial ? framed(s.position, s.look) : s.position)), look: new Vector3(...(s.lookNarrow && window.innerWidth < window.innerHeight ? s.lookNarrow : s.look)) };
  }, [guide, framed]);
  const startTour = () => {
    const instant = reducedMotion() || mode === 'walk';
    flight.current?.kill();
    tour.current = { moving: !instant, arrived: null, pending: null, at: 0 };
    setStop(0); setPanel(null); setPicked(null); setTouched(true); setView(null); setActive(true);
    const go = () => { setMode('tour'); setTourTarget((t) => ({ at: 0, instant, from: instant ? null : 0, n: (t?.n ?? 0) + 1 })); };
    if (instant) crossfade(go); else go();
    root.current?.focus({ preventScroll: true });
  };

  /** End the tour, walk or ride: back to the first view. */
  const leave = () => showView(home);
  const leaveRef = useRef(leave);
  leaveRef.current = leave;

  /* ---------------------------------------------------------- points */
  const pick = (id: string) => {
    const p = config.points?.find((x) => x.id === id), c = controls.current;
    if (!p || !c) return;
    setPicked(id); setPanel(null); setPoints(true);
    if (p.view) { goTo(p.view.position, p.view.target, null, !!config.model && p.view.position[1] < 7); return; }
    // no view of its own: nearer to it, from outside
    const out = new Vector3(p.position[0] - config.views[0].target[0], 0, p.position[2] - config.views[0].target[2]);
    if (out.length() < 1) out.copy(c.object.position).sub(c.target).setY(0);
    const d = config.minDistance * 4;
    out.setLength(d);
    goTo([p.position[0] + out.x, p.position[1] + d * 0.4, p.position[2] + out.z], p.position, null);
  };

  /* ------------------------------------------------------------- keys */
  const onKey = (e: React.KeyboardEvent) => {
    if (mode !== 'orbit' || (e.target as HTMLElement).closest('input, .viewer-panel, .viewer__toolbar')) return;
    const step = 0.12;
    switch (e.key) {
      case 'ArrowLeft': orbitBy(-step, 0); break;
      case 'ArrowRight': orbitBy(step, 0); break;
      case 'ArrowUp': orbitBy(0, -step * 0.6); break;
      case 'ArrowDown': orbitBy(0, step * 0.6); break;
      case '+': case '=': zoomBy(0.8); break;
      case '-': case '_': zoomBy(1.25); break;
      default: return;
    }
    e.preventDefault();
  };
  const onDocKey = useRef<(e: KeyboardEvent) => void>(() => {});
  onDocKey.current = (e) => {
    if (!onScreen || document.querySelector('dialog[open]')) return;
    if (mode === 'tour' && !(e.target as HTMLElement).closest?.('input, select, textarea')) {
      const dir = e.key === 'ArrowRight' || e.key === 'PageDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 0;
      if (dir) { goStop(tour.current.at + dir); e.preventDefault(); return; }
    }
    if (e.key !== 'Escape') return;
    // one thing at a time: the card, the panel, the tour or walk, then 3D itself
    if (picked) setPicked(null);
    else if (panel) setPanel(null);
    else if (mode !== 'orbit') leave();
    else onExit();
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => onDocKey.current(e);
    const down = (e: PointerEvent) => setActive(!!root.current?.contains(e.target as Node));
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', down);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', down); };
  }, []);

  useEffect(() => { root.current?.focus({ preventScroll: true }); }, []);
  // nothing is drawn while the viewer is scrolled out of sight
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.02 });
    io.observe(root.current!);
    return () => io.disconnect();
  }, []);
  // on a phone the panel is a sheet at the bottom: the model moves up into the space above it
  useLayoutEffect(() => { setSheet(panel && isPhone() && panelEl.current ? panelEl.current.offsetHeight : 0); }, [panel, cut]);

  /* ---------------------------------------------------------- render */
  const tools: { id: PanelId; label: string; icon: ReactNode; on?: boolean }[] = [
    { id: 'views', label: 'Views', icon: <Cube /> },
    ...(config.sections ? [{ id: 'section' as const, label: 'Section', icon: <Slice />, on: !!cut }] : []),
    ...(config.finishes ? [{ id: 'finish' as const, label: 'Finish', icon: <Swatch /> }] : []),
    ...(config.modules ? [{ id: 'modules' as const, label: 'Modules', icon: <Explode />, on: apart > 0 }] : []),
    ...(config.walk ? [{ id: 'walk' as const, label: 'Walk', icon: <WalkIcon />, on: mode === 'walk' }] : []),
    ...(config.points && !config.sections ? [{ id: 'info' as const, label: 'Info', icon: <Info />, on: points }] : []),
    ...(ride ? [{ id: 'ride' as const, label: 'Ride', icon: <Track />, on: mode === 'ride' }] : []),
  ];
  const openTool = (id: PanelId) => {
    if (id === 'info' && panel !== 'info') setPoints(true);
    setTouched(true);
    setPanel((p) => (p === id ? null : id));
  };
  const showPoints = points && ready && mode === 'orbit' ? config.points ?? null : null;
  const card = !panel && points ? config.points?.find((p) => p.id === picked) : undefined;
  const pointSwitch = (
    <label className="switch">
      <input type="checkbox" checked={points} onChange={(e) => { setPoints(e.target.checked); if (!e.target.checked) setPicked(null); }} />
      <span>Show points on the model</span>
    </label>
  );
  const endLabel = { orbit: 'Exit 3D', walk: 'Stop walking', tour: 'End tour', ride: 'Stop ride' }[mode];

  return (
    <div
      ref={root}
      className={`viewer is-${mode}`}
      tabIndex={-1}
      onKeyDown={onKey}
      onPointerDown={() => setTouched(true)}
      role="region"
      aria-label={`3D model of ${project.title}`}
    >
      <Canvas
        className="viewer__canvas"
        shadows="percentage"
        dpr={dpr}
        frameloop={onScreen ? 'demand' : 'never'}
        camera={{ fov: window.innerWidth < window.innerHeight ? 50 : 38, near: 0.2, far: 5000 }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping, toneMappingExposure: 1 }}
        onCreated={(st) => { r3f.current = st; setCreated(true); }}
      >
        <Scene
          config={config}
          model={model}
          finish={finish}
          planes={planes}
          stamp={`${!!model} ${finish} ${cut?.id} ${cut?.value} ${apart}`}
          apart={apart}
          points={showPoints}
          pointLayer={pointLayer}
          zoomable={active}
          spin={!touched && ready && !reducedMotion()}
          locked={mode !== 'orbit'}
          quality={quality}
          covered={covered}
          onControls={onControls}
          onSlow={onSlow}
        />
        {mode === 'tour' && guide && tourTarget && <TourRig data={guide} target={tourTarget} pose={pose} onArrive={onArrive} onSwipe={onSwipe} />}
        {mode === 'walk' && model && walk && walkStart && <Walk model={model} input={walkInput} start={walkStart} places={walk.places} onPlace={setPlace} />}
      </Canvas>

      <div ref={pointLayer} className="points">
        {showPoints?.map((p) => (
          <button key={p.id} className={`point is-hidden${picked === p.id ? ' is-selected' : ''}`} data-label={p.title} aria-pressed={picked === p.id} onClick={() => pick(p.id)}>
            <i aria-hidden="true" /><span>{p.title}</span>
          </button>
        ))}
      </div>

      {fade && <img className={`viewer__fade${fade.on ? ' is-on' : ''}`} src={fade.src} alt="" aria-hidden="true" onTransitionEnd={() => { if (!fade.on) setFade(null); }} />}
      <ModelLoading project={project} share={config.model ? share : undefined} done={ready} />

      <div className="viewer__top">
        {heroSwitch}
        <div className="viewer__toolbar" role="toolbar" aria-label="3D tools">
          {tools.map((t) => (
            <button key={t.id} className={`tool tool--named${panel === t.id ? ' is-on' : t.on ? ' is-set' : ''}`} disabled={!ready} aria-expanded={panel === t.id} aria-controls={`viewer-panel-${t.id}`} onClick={() => openTool(t.id)}>
              {t.icon}<span>{t.label}</span>
            </button>
          ))}
        </div>
        <button className="viewer__exit" onClick={mode === 'orbit' ? onExit : leave}>
          {mode === 'orbit' ? <Exit /> : <Stop />} {endLabel} {!touch && <span className="viewer__kbd">Esc</span>}
        </button>
      </div>

      {panel && (
        <div className="viewer-panel" id={`viewer-panel-${panel}`} ref={panelEl} role="group" aria-labelledby="viewer-panel-title">
          <div className="viewer-panel__head">
            <p className="viewer-panel__title" id="viewer-panel-title">{tools.find((t) => t.id === panel)?.label}</p>
            <button className="viewer-panel__close" onClick={() => setPanel(null)} aria-label="Close panel"><Close /></button>
          </div>
          {panel === 'views' && (
            <>
              <div className="seg">
                {config.views.map((v) => <button key={v.id} className={view === v.id ? 'is-on' : ''} aria-pressed={view === v.id} onClick={() => showView(v.id)}>{v.label}</button>)}
              </div>
              {config.sections && config.points && pointSwitch}
            </>
          )}
          {panel === 'section' && (
            <>
              <div className="seg">
                <button className={!cut ? 'is-on' : ''} aria-pressed={!cut} onClick={() => { if (cut) { setCut(null); showView(home); } }}>Off</button>
                {config.sections!.map((s) => (
                  <button key={s.id} className={cut?.id === s.id ? 'is-on' : ''} aria-pressed={cut?.id === s.id} onClick={() => { setCut({ id: s.id, value: s.initial }); goTo(s.position, s.target, null); }}>{s.label}</button>
                ))}
              </div>
              {section && cut && (
                <label className="viewer-panel__range">
                  <span>Cut position <em>{section.note}</em></span>
                  <input type="range" min={section.min} max={section.max} step={0.05} value={cut.value}
                    onChange={(e) => setCut({ id: section.id, value: Number(e.target.value) })}
                    aria-valuetext={`${Math.round(((cut.value - section.min) / (section.max - section.min)) * 100)}%`} />
                </label>
              )}
            </>
          )}
          {panel === 'finish' && (
            <div className="seg seg--two">
              {config.finishes!.map((f) => <button key={f.id} className={finish === f.id ? 'is-on' : ''} aria-pressed={finish === f.id} onClick={() => setFinish(f.id)}>{f.label}</button>)}
            </div>
          )}
          {panel === 'modules' && config.modules && (
            <>
              <div className="seg seg--two">
                <button className={!apart ? 'is-on' : ''} aria-pressed={!apart} onClick={() => { setApart(0); showView(home); }}>Assembled</button>
                <button className={apart ? 'is-on' : ''} aria-pressed={!!apart} onClick={() => { setApart(1); goTo(config.modules!.position, config.modules!.target, null); }}>Separated</button>
              </div>
              <p className="viewer-panel__note">{config.modules.note}</p>
            </>
          )}
          {panel === 'ride' && ride && (
            <>
              {reducedMotion()
                ? <div className="seg">{ride.stops.map((st) => <button key={st.label} onClick={() => startRide(st.t)}>{st.label}</button>)}</div>
                : <button className="btn btn--solid viewer-panel__cta" onClick={() => startRide()}><Play /> Ride along the track</button>}
              <p className="viewer-panel__note">{ride.note}</p>
            </>
          )}
          {panel === 'walk' && walk && (
            <>
              <button className="btn btn--solid viewer-panel__cta" onClick={() => walkFrom(walk.places[0])}><WalkIcon /> Walk freely</button>
              <p className="viewer-panel__sub">Or start from</p>
              <div className="seg">{walk.places.slice(1).map((p) => <button key={p.id} onClick={() => walkFrom(p)}>{p.label}</button>)}</div>
            </>
          )}
          {panel === 'info' && (
            <>
              {pointSwitch}
              <ul className="viewer-list">
                {config.points!.map((p) => <li key={p.id}><button onClick={() => pick(p.id)}><span>{p.title}</span>{p.value && <em>{p.value}</em>}</button></li>)}
              </ul>
            </>
          )}
        </div>
      )}

      {card && (
        <div className="viewer-card" role="group" aria-label={card.title}>
          <button className="viewer-card__close" onClick={() => setPicked(null)} aria-label="Close"><Close /></button>
          <p className="viewer-card__title">{card.title}</p>
          {card.value && <p className="viewer-card__value">{card.value}</p>}
          <p className="viewer-card__source">{card.source}</p>
        </div>
      )}

      {!panel && (
        <div className="viewer__bottom">
          {mode === 'orbit' && config.note && (
            <details className="viewer__label">
              <summary>{config.model ? 'About this model' : 'Simplified model'}</summary>
              <p>{config.note}</p>
            </details>
          )}
          {mode === 'orbit' && ready && (
            <div className="viewer__right">
              <span className={`viewer__hint${touched ? ' is-gone' : ''}`} aria-hidden={touched}>{touch ? 'Drag to rotate · pinch to zoom' : 'Drag to rotate · scroll to zoom'}</span>
              {!touch && (
                <div className="viewer__zoom" role="group" aria-label="Zoom">
                  <button className="tool" onClick={() => zoomBy(0.8)} aria-label="Zoom in" title="Zoom in"><Plus /></button>
                  <button className="tool" onClick={() => zoomBy(1.25)} aria-label="Zoom out" title="Zoom out"><Minus /></button>
                </div>
              )}
              {guide && <button className="viewer__cta" onClick={startTour}><Play /> Take the tour</button>}
            </div>
          )}
          {mode === 'tour' && guide && <TourCard stops={guide.stops} at={stop} touch={touch} onGo={goStop} />}
          {mode === 'walk' && (
            <div className="viewer-walk" role="group" aria-label="Walking">
              <div className="viewer-walk__text">
                <p className="viewer-walk__place" aria-live="polite">{place || 'Exploring'}</p>
                <p className="viewer-walk__help">{touch ? 'Hold the arrows to walk and turn. Drag to look round.' : 'W A S D or arrow keys to walk, Shift to run. Drag to look round.'}</p>
              </div>
              {touch && (
                <div className="viewer-walk__pad">
                  <button className="tool" aria-label="Turn left" {...hold('turn', 1)}><ArrowLeft /></button>
                  <button className="tool" aria-label="Walk forward" {...hold('forward', 1)}><ArrowUp /></button>
                  <button className="tool" aria-label="Walk back" {...hold('forward', -1)}><ArrowDown /></button>
                  <button className="tool" aria-label="Turn right" {...hold('turn', -1)}><ArrowRight /></button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/** The tour's caption and controls: stop name, the project's words for it, Back / Next and a dot per stop. Swipe it to move. */
function TourCard({ stops, at, touch, onGo }: { stops: { label: string; caption: string }[]; at: number; touch: boolean; onGo: (i: number) => void }) {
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
        <p className="viewer-guide__label">{stop.label}</p>
        <p className="viewer-guide__caption">{stop.caption}</p>
      </div>
      <div className="viewer-guide__nav">
        <button className="tool" onClick={() => onGo(at - 1)} disabled={at === 0} aria-label="Previous stop" title="Previous stop"><ArrowLeft /></button>
        <ol className="viewer-guide__dots" aria-label="Stops">
          {stops.map((s, i) => (
            <li key={s.label}><button className={i === at ? 'is-on' : ''} aria-current={i === at ? 'step' : undefined} aria-label={`Stop ${i + 1}: ${s.label}`} title={s.label} onClick={() => onGo(i)} /></li>
          ))}
        </ol>
        <button className="tool" onClick={() => onGo(at + 1)} disabled={at === stops.length - 1} aria-label="Next stop" title="Next stop"><ArrowRight /></button>
      </div>
      <p className="viewer-guide__help">{touch ? 'Drag to look round · swipe for the next stop' : 'Drag to look round · arrow keys for the next stop'}</p>
    </div>
  );
}
