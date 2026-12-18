import { Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { Fog, Vector3 } from 'three';
import gsap from 'gsap';
import { Atmosphere, SunLight, type Quality } from '../shared';
import { GlbModel } from '../Scene';
import { glbExists } from '../support';
import type { ModelProps, Vec3 } from '../types';
import { HouseMassing } from '../house/HouseMassing';
import { HouseSite } from '../house/HouseSite';
import { RioMassing, RioSite } from '../rio/RioMassing';
import { CoffeeMassing, CoffeeSite } from '../coffee/CoffeeMassing';
import { BgcMassing, BgcSite } from '../bgc/BgcMassing';
import '../viewer.css';

interface HomeSite {
  slug: string;
  offset: Vec3;
  Massing: ComponentType<ModelProps>;
  Site: ComponentType<{ quality: Quality; glb?: boolean }>;
  /** Camera position and target in the site's own frame. */
  camera: Vec3;
  target: Vec3;
  shadow: { centre: Vec3; extent: number };
}

/** Sites far apart; fog scales with camera distance so only the current one shows. */
const SPACING = 1500;
const SITES: HomeSite[] = [
  { slug: 'rio-verde-center', offset: [0, 0, 0], Massing: RioMassing, Site: RioSite,
    camera: [74, 30, 22], target: [30, 2.5, -17], shadow: { centre: [45, 0, 0], extent: 60 } },
  { slug: 'two-storey-residence', offset: [SPACING, 0, 0], Massing: HouseMassing, Site: HouseSite,
    camera: [33, 11.5, 33], target: [8.25, 3.4, 6.6], shadow: { centre: [10, 0, 7], extent: 30 } },
  { slug: 'modular-coffee-shop', offset: [SPACING * 2, 0, 0], Massing: CoffeeMassing, Site: CoffeeSite,
    camera: [19, 7, 19], target: [4.8, 2, 3.8], shadow: { centre: [5, 0, 4], extent: 22 } },
  { slug: 'bgc-pulse-station', offset: [SPACING * 3, 0, 0], Massing: BgcMassing, Site: BgcSite,
    camera: [82, 34, 92], target: [0, 10, 0], shadow: { centre: [0, 0, 0], extent: 70 } },
];

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const none: never[] = [];

/** Portrait screens see less width: back the camera off. */
function framed(site: HomeSite, aspect: number) {
  const k = aspect >= 1.3 ? 1 : Math.min(2.2, Math.pow(1.3 / aspect, 0.8));
  const t = site.target;
  const c = site.camera.map((v, i) => t[i] + (v - t[i]) * k) as Vec3;
  return { pos: add(c, site.offset), target: add(t, site.offset) };
}

function Rig({ index, touchOnly, reduced, onArrive }: { index: number; touchOnly: boolean; reduced: boolean; onArrive: () => void }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera, size, scene } = useThree();
  const first = useRef(true);

  useEffect(() => {
    const c = controls.current;
    if (!c) return;
    const { pos, target } = framed(SITES[index], size.width / Math.max(1, size.height));
    if (first.current || reduced) {
      first.current = false;
      camera.position.set(...pos);
      c.target.set(...target);
      c.update();
      onArrive();
      return;
    }
    const from = camera.position.clone(), fromT = c.target.clone();
    const to = new Vector3(...pos), toT = new Vector3(...target);
    const lift = Math.max(60, from.distanceTo(to) * 0.08);
    const s = { t: 0 };
    c.enabled = false;
    const tween = gsap.to(s, {
      t: 1, duration: 2.4, ease: 'power2.inOut',
      onUpdate: () => {
        camera.position.lerpVectors(from, to, s.t);
        camera.position.y += Math.sin(Math.PI * s.t) * lift;
        c.target.lerpVectors(fromT, toT, s.t);
        c.update();
      },
      onComplete: () => { c.enabled = !touchOnly; onArrive(); },
    });
    return () => { tween.kill(); };
  }, [index, size.width, size.height]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fog follows the viewing distance, hiding the other sites and the ground's edge.
  useFrame(() => {
    const c = controls.current;
    if (!c || !(scene.fog instanceof Fog)) return;
    const d = camera.position.distanceTo(c.target);
    scene.fog.near = d * 1.5;
    scene.fog.far = d * 5;
  });

  return (
    <OrbitControls
      ref={controls}
      enabled={!touchOnly}
      enableZoom={false}
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      autoRotate={!reduced}
      autoRotateSpeed={0.3}
      minPolarAngle={0.5}
      maxPolarAngle={Math.PI / 2 - 0.08}
    />
  );
}

export default function HomeScene({ index, onReady, onGlb }: { index: number; onReady: () => void; onGlb?: (slug: string) => void }) {
  const touchOnly = useMemo(() => window.matchMedia('(pointer: coarse)').matches, []);
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const quality: Quality = useMemo(() => (touchOnly || window.innerWidth < 768 ? 'low' : 'high'), [touchOnly]);
  const [shown, setShown] = useState(index); // sun follows the site we have arrived at
  // A GLB dropped into public/models replaces that project's massing here too.
  const [glbs, setGlbs] = useState<Record<string, boolean>>({});
  useEffect(() => {
    let live = true;
    SITES.forEach((s) => glbExists(`/models/${s.slug}.glb`).then((ok) => { if (live && ok) { setGlbs((g) => ({ ...g, [s.slug]: true })); onGlb?.(s.slug); } }));
    return () => { live = false; };
  }, []);
  const site = SITES[shown];

  return (
    <Canvas
      className="home__canvas"
      shadows
      dpr={quality === 'high' ? [1, 1.75] : [1, 1.5]}
      camera={{ fov: 38, near: 0.5, far: 6000 }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMappingExposure: 0.95 }}
      onCreated={() => requestAnimationFrame(() => requestAnimationFrame(onReady))}
      aria-hidden="true"
    >
      <Atmosphere quality={quality} skyDistance={40000} />
      <SunLight centre={add(site.shadow.centre, site.offset)} extent={site.shadow.extent} quality={quality} />
      <mesh rotation-x={-Math.PI / 2} position={[SPACING * 1.5, -0.05, 0]} receiveShadow>
        <planeGeometry args={[SPACING * 6, 4000]} />
        <meshStandardMaterial color="#b4bc9f" roughness={1} />
      </mesh>
      {SITES.map((s, i) => (
        // keep only the current site and its neighbours mounted on phones
        (quality === 'high' || Math.abs(i - index) <= 1 || Math.abs(i - shown) <= 1) && (
          <group key={s.slug} position={s.offset}>
            <s.Site quality={quality} glb={!!glbs[s.slug]} />
            {glbs[s.slug]
              ? <Suspense fallback={null}><GlbModel url={`/models/${s.slug}.glb`} finish="original" clippingPlanes={none} /></Suspense>
              : <s.Massing finish="clay" clippingPlanes={none} />}
          </group>
        )
      ))}
      <Rig index={index} touchOnly={touchOnly} reduced={reduced} onArrive={() => setShown(index)} />
    </Canvas>
  );
}
