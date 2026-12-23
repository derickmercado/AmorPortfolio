import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { PerspectiveCamera, type Object3D, type Plane } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { InfoPoint, ViewerConfig } from './types';
import type { Model } from './model';
import { Atmosphere, SunLight, type Quality } from './shared';
import { PointsRig } from './Points';

interface SceneProps {
  config: ViewerConfig;
  model: Model | null;
  finish: string;
  planes: Plane[];
  /** Changes whenever the shadow must be drawn again. */
  stamp: string;
  apart: number;
  points: InfoPoint[] | null;
  pointLayer: React.RefObject<HTMLElement | null>;
  zoomable: boolean;
  spin: boolean;
  /** Camera driven by a ride, tour or walk: orbit controls off. */
  locked: boolean;
  quality: Quality;
  /** Height covered by the page header and by an open sheet, so the model is centred in what is left. */
  covered: { top: number; bottom: number };
  onControls: (c: OrbitControlsImpl) => void;
  onSlow: () => void;
}

/** Centre the picture in the part of the canvas that the header and an open sheet leave free. */
function Centring({ top, bottom }: { top: number; bottom: number }) {
  const { camera, size, invalidate } = useThree();
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    camera.setViewOffset(size.width, size.height, 0, (bottom - top) / 2, size.width, size.height);
    invalidate();
  }, [camera, size, top, bottom, invalidate]);
  return null;
}

/** Reports when frames that follow each other take too long, so the picture can be drawn at a lower resolution. */
function Pace({ onSlow }: { onSlow: () => void }) {
  const s = useRef({ n: 0, sum: 0, skip: 20 });
  useFrame((_, dt) => {
    const q = s.current;
    if (dt > 0.4) { q.n = q.sum = 0; return; }   // the scene was at rest
    if (q.skip > 0) { q.skip--; return; }
    q.n++; q.sum += dt;
    if (q.n < 24) return;
    if (q.sum / q.n > 1 / 42) { onSlow(); q.skip = 12; }
    q.n = q.sum = 0;
  });
  return null;
}

/** Keeps the gentle opening turn going, at the same speed whatever the screen's refresh rate. */
function Turning() {
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null, invalidate = useThree((s) => s.invalidate);
  useEffect(invalidate, [invalidate, controls]);
  useFrame((_, dt) => { if (controls) controls.autoRotateSpeed = Math.min(dt, 0.1) * 24; invalidate(); }, -2);
  return null;
}

/** The full model. Furniture and other small things inside are left out while the building is far away. */
function FullModel({ model, centre }: { model: Model; centre: [number, number, number] }) {
  const inside = useMemo(() => { const out: Object3D[] = []; model.scene.traverse((o) => { if (o.name.startsWith('inside')) out.push(o); }); return out; }, [model]);
  useFrame(({ camera }) => {
    const near = Math.hypot(camera.position.x - centre[0], camera.position.y - centre[1], camera.position.z - centre[2]) < 75;
    inside.forEach((o) => { o.visible = near; });
  }, -0.4);
  return <primitive object={model.scene} />;
}

export function Scene(props: SceneProps) {
  const { config, model, quality, zoomable, locked, planes } = props;
  const controls = useRef<OrbitControlsImpl>(null);
  const { gl, invalidate } = useThree();
  const moved = useCallback(() => { gl.shadowMap.needsUpdate = true; invalidate(); }, [gl, invalidate]);

  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  useEffect(() => { if (controls.current) props.onControls(controls.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    c.enableZoom = zoomable;
    c.enabled = !locked;
    gl.domElement.style.touchAction = 'none';
    invalidate();
  }, [zoomable, locked, gl, invalidate]);

  const { Massing, Site } = config;
  return (
    <>
      <Atmosphere quality={quality} />
      <SunLight centre={config.centre} extent={config.shadowExtent} quality={quality} stamp={props.stamp} />
      <Centring {...props.covered} />
      {props.spin && <Turning />}
      <Pace onSlow={props.onSlow} />
      <Site quality={quality} />
      {model && <FullModel model={model} centre={config.views[0].target} />}
      {Massing && <Massing finish={props.finish} clippingPlanes={planes} apart={props.apart} onMove={moved} />}
      {props.points && <PointsRig points={props.points} layer={props.pointLayer} solid={model?.solid} planes={planes} />}
      <OrbitControls
        ref={controls}
        makeDefault
        target={config.views[0].target}
        enableDamping
        dampingFactor={0.08}
        minDistance={config.minDistance}
        maxDistance={config.maxDistance}
        maxPolarAngle={Math.PI / 2}
        autoRotate={props.spin}
        screenSpacePanning={false}
      />
    </>
  );
}
