import { Suspense, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, useGLTF } from '@react-three/drei';
import { Atmosphere, SunLight, type Quality } from './shared';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Fog, Mesh, MeshStandardMaterial, type Material, type Plane } from 'three';
import type { CameraView, ExplorePlace, InfoPoint, ViewerConfig } from './types';
import { ExploreControls, type ExploreInput } from './Explore';

useGLTF.setDecoderPath('/draco/');

export type { Quality };

interface SceneProps {
  config: ViewerConfig;
  /** Views and information points in use (her own model has its own). */
  views: CameraView[];
  infoPoints: InfoPoint[];
  finish: string;
  clippingPlanes: Plane[];
  glb: boolean;
  showInfo: boolean;
  selectedInfo: string | null;
  onSelectInfo: (id: string) => void;
  active: boolean;
  touchOnly: boolean;
  autoOrbit: boolean;
  /** Camera driven by a ride, walkthrough or exploring: keep the orbit controls off. */
  locked?: boolean;
  /** Free first-person exploring of her model, when on. */
  explore?: { input: React.RefObject<ExploreInput>; jump: { place: ExplorePlace; n: number } | null; ghost: boolean; doors: Array<[number, number, number]>; onReady: () => void } | null;
  quality: Quality;
  feature?: number;
  onControls: (c: OrbitControlsImpl) => void;
}


/* ---------------------------------------------------------------- model */

export function GlbModel({ url, finish, clippingPlanes }: { url: string; finish: string; clippingPlanes: Plane[] }) {
  const { scene } = useGLTF(url);
  const clay = useMemo(() => new MeshStandardMaterial({ color: '#efedea', roughness: 0.85, clippingPlanes }), [clippingPlanes]);
  useEffect(() => {
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = o.receiveShadow = true;
      if (!o.userData.original) o.userData.original = o.material;
      o.material = finish === 'clay' ? clay : o.userData.original;
      const mats: Material[] = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => { m.clippingPlanes = clippingPlanes; m.clipShadows = true; m.needsUpdate = true; });
    });
  }, [scene, finish, clay, clippingPlanes]);
  return <primitive object={scene} />;
}

/* -------------------------------------------------------------- hotspots */

function Hotspots({ points, selected, onSelect }: { points: InfoPoint[]; selected: string | null; onSelect: (id: string) => void }) {
  return (
    <>
      {points.map((p) => (
        <Html key={p.id} position={p.position} center zIndexRange={[20, 10]}>
          <button
            className={`hotspot${selected === p.id ? ' is-selected' : ''}`}
            data-label={p.title}
            onClick={(e) => { e.stopPropagation(); onSelect(p.id); }}
            aria-label={`${p.title}${p.value ? `, ${p.value}` : ''}`}
            aria-pressed={selected === p.id}
          >
            <span aria-hidden="true" />
          </button>
        </Html>
      ))}
    </>
  );
}

/* ------------------------------------------------------------------ scene */

export function Scene(props: SceneProps) {
  const { config, finish, clippingPlanes, glb, quality, active, touchOnly, autoOrbit } = props;
  const controls = useRef<OrbitControlsImpl>(null);
  const gl = useThree((s) => s.gl);
  const start = props.views.find((v) => v.id === config.defaultView)!;

  useEffect(() => { gl.localClippingEnabled = true; }, [gl]);
  useEffect(() => { if (controls.current) props.onControls(controls.current); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep page scrolling free until the visitor clicks into the viewer.
  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    c.enableZoom = active;
    c.enabled = !props.locked && (active || !touchOnly);
    gl.domElement.style.touchAction = active ? 'none' : 'pan-y';
  }, [active, touchOnly, gl, props.locked]);

  // Fog follows the viewing distance so large sites and close-ups both read clearly.
  const scene = useThree((s) => s.scene);
  useFrame(({ camera }) => {
    const c = controls.current;
    if (!c || !(scene.fog instanceof Fog)) return;
    const d = Math.max(32, camera.position.distanceTo(c.target));
    scene.fog.near = d * 1.6;
    scene.fog.far = d * 6;
  });

  const { Massing } = config;

  return (
    <>
      <Atmosphere quality={quality} />
      <SunLight centre={config.centre} extent={config.shadowExtent} quality={quality} />

      <config.Site quality={quality} finish={finish} glb={glb} />
      <Suspense fallback={null}>
        {glb
          ? <GlbModel url={config.glb} finish={finish} clippingPlanes={clippingPlanes} />
          : <Massing finish={finish} clippingPlanes={clippingPlanes} feature={props.feature} />}
      </Suspense>
      {props.explore && glb && (
        <Suspense fallback={null}>
          <ExploreControls url={config.glb} {...props.explore} />
        </Suspense>
      )}
      {props.showInfo && <Hotspots points={props.infoPoints} selected={props.selectedInfo} onSelect={props.onSelectInfo} />}

      <OrbitControls
        ref={controls}
        makeDefault
        target={start.target}
        enableDamping
        dampingFactor={0.08}
        minDistance={config.minDistance}
        maxDistance={config.maxDistance}
        maxPolarAngle={Math.PI / 2 - 0.04}
        autoRotate={autoOrbit}
        autoRotateSpeed={0.35}
        enablePan={active}
        screenSpacePanning={false}
      />
    </>
  );
}
