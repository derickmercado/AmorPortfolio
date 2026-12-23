import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Environment, Lightformer } from '@react-three/drei';
import { BackSide, BufferAttribute, Color, CylinderGeometry, Fog, IcosahedronGeometry, Mesh, MeshStandardMaterial, Object3D, PerspectiveCamera, ShaderMaterial, Vector3, type BufferGeometry, type Texture } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import type { Vec3 } from './types';

export type Quality = 'high' | 'low';

const SUN: Vec3 = [30, 24, 18];
export const HORIZON = '#dfe8ee', ZENITH = '#9fbdd3';

/**
 * One sky, one light and one haze for every project, view and finish. The sky is a plain gradient
 * drawn in screen colours (never tone mapped), and the haze fades the ground into its horizon colour,
 * so the ground's edge is never seen. No network assets.
 */
export function Atmosphere({ quality }: { quality: Quality }) {
  const dome = useRef<Mesh>(null);
  const controls = useThree((s) => s.controls) as OrbitControlsImpl | null;
  const scene = useThree((s) => s.scene);
  const mat = useMemo(() => new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
    uniforms: { low: { value: new Color(HORIZON).convertLinearToSRGB() }, high: { value: new Color(ZENITH).convertLinearToSRGB() } },
    vertexShader: 'varying vec3 d; void main() { d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec3 d; uniform vec3 low, high; void main() { float h = smoothstep(0.0, 0.55, normalize(d).y); gl_FragColor = vec4(mix(low, high, h), 1.0); }',
  }), []);
  useEffect(() => { scene.fog = new Fog(HORIZON, 50, 200); return () => { scene.fog = null; }; }, [scene]);
  useFrame(({ camera }) => {
    dome.current?.position.copy(camera.position);
    // haze and clipping distances follow how far away the subject is
    const d = Math.max(30, controls ? camera.position.distanceTo(controls.target) : 60);
    if (scene.fog instanceof Fog) { scene.fog.near = d * 1.5; scene.fog.far = d * 5; }
    if (camera instanceof PerspectiveCamera) {
      const near = Math.min(3, Math.max(0.12, d * 0.006 - 0.06));
      if (Math.abs(near - camera.near) > near * 0.15) { camera.near = near; camera.far = 5000; camera.updateProjectionMatrix(); }
    }
  }, -0.5);
  return (
    <>
      <mesh ref={dome} material={mat} renderOrder={-1000} frustumCulled={false}><sphereGeometry args={[100, 24, 16]} /></mesh>
      <Environment resolution={quality === 'high' ? 128 : 64} frames={1} environmentIntensity={0.7}>
        <Lightformer intensity={1.6} color="#ffffff" position={[0, 20, 0]} rotation-x={Math.PI / 2} scale={[40, 40, 1]} />
        <Lightformer intensity={0.9} color="#dce9f5" position={[-25, 6, 10]} rotation-y={Math.PI / 2} scale={[40, 12, 1]} />
        <Lightformer intensity={0.6} color="#fff3e0" position={[25, 6, -10]} rotation-y={-Math.PI / 2} scale={[40, 12, 1]} />
        <Lightformer intensity={0.5} color="#c9d2c0" position={[0, -2, 0]} rotation-x={-Math.PI / 2} scale={[60, 60, 1]} />
      </Environment>
      <hemisphereLight args={['#e6eef6', '#b9b8a8', 1.05]} />
    </>
  );
}

/**
 * Warm sun aimed at `centre`, its shadow covering ±extent metres. The shadow is drawn only when something
 * changes (`stamp`), not on every frame. The offset along each surface follows the size of a shadow pixel:
 * a fixed small one left stripes on sunlit walls.
 */
export function SunLight({ centre, extent, quality, stamp }: { centre: Vec3; extent: number; quality: Quality; stamp: unknown }) {
  const { gl, invalidate } = useThree();
  const target = useMemo(() => new Object3D(), []);
  const size = quality === 'high' ? (extent > 40 ? 4096 : 2048) : extent > 40 ? 2048 : 1024, k = extent / 30;
  useEffect(() => { gl.shadowMap.autoUpdate = false; gl.shadowMap.needsUpdate = true; invalidate(); }, [gl, invalidate, stamp]);
  return (
    <>
      <primitive object={target} position={centre} />
      <directionalLight
        target={target}
        position={[centre[0] + SUN[0] * k, centre[1] + SUN[1] * k, centre[2] + SUN[2] * k]}
        intensity={2.7}
        color="#fff4e4"
        castShadow
        shadow-mapSize={[size, size]}
        shadow-bias={-0.0002}
        shadow-normalBias={((extent * 2) / size) * 2.2}
        shadow-radius={2}
        shadow-camera-left={-extent}
        shadow-camera-right={extent}
        shadow-camera-top={extent}
        shadow-camera-bottom={-extent}
        shadow-camera-near={1}
        shadow-camera-far={extent * 4}
      />
    </>
  );
}

/* ---------------------------------------------------------------- planting */

const paint = (g: BufferGeometry, hex: string) => {
  const c = new Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g.index ? g.toNonIndexed() : g;
};
const blob = (x: number, y: number, z: number, r: number, hex: string) => paint(new IcosahedronGeometry(r, 1).translate(x, y, z), hex);
let treeGeo: BufferGeometry[] | null = null, shrubGeo: BufferGeometry | null = null;
/** Simple low-poly tree, about 6 m tall at scale 1, as one mesh. */
function trees() {
  return (treeGeo ??= [0, 1].map((v) => mergeGeometries([
    paint(new CylinderGeometry(0.12, 0.18, 2.6, 7).translate(0, 1.3, 0), '#6b5a49'),
    ...([[0, 3.6, 0, 1.7], [0.9, 3.0, 0.4, 1.2], [-0.8, 3.2, -0.3, 1.25], [0.1, 4.4, -0.2, 1.1]] as const).map(([x, y, z, r], k) => blob(x, y, z, r, (v + k) % 2 ? '#6a8754' : '#7a9562')),
  ])!));
}
const leafMat = () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true });
let plain: MeshStandardMaterial | null = null;

/**
 * Trees. With `clear` (points of the building), a tree standing between the camera and the building fades
 * until it no longer hides it.
 */
export function Trees({ at, clear }: { at: Array<[x: number, z: number, scale: number]>; clear?: Vec3[] }) {
  const mats = useMemo(() => (clear ? at.map(leafMat) : []), [at, clear]);
  const pts = useMemo(() => clear?.map((p) => new Vector3(...p)) ?? [], [clear]);
  const tmp = useMemo(() => ({ c: new Vector3(), d: new Vector3(), q: new Vector3() }), []);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useFrame(({ camera }, dt) => {
    if (!mats.length) return;
    let moving = false;
    at.forEach(([x, z, s], i) => {
      const { c, d, q } = tmp, r = 2.5 * s;
      c.set(x, 3.4 * s, z);
      const blocks = pts.some((p) => {
        d.copy(p).sub(camera.position);
        const len = d.length(); d.divideScalar(len);
        const t = q.copy(c).sub(camera.position).dot(d);
        return t > 0 && t < len && q.addScaledVector(d, -t).length() < r;
      }) || camera.position.distanceTo(c) < r * 1.8 + 1.5;
      const m = mats[i], want = blocks ? 0.07 : 1;
      if (Math.abs(m.opacity - want) > 0.005) {
        m.opacity += (want - m.opacity) * Math.min(1, Math.max(dt, 0.016) * 7);
        if (Math.abs(m.opacity - want) <= 0.02) m.opacity = want;
        const see = m.opacity < 1;
        if (m.transparent !== see) { m.transparent = see; m.depthWrite = !see; m.needsUpdate = true; }
        moving = true;
      }
    });
    if (moving) invalidate();
  });
  plain ??= leafMat();
  return <>{at.map(([x, z, s], i) => <mesh key={i} geometry={trees()[i % 2]} material={mats[i] ?? plain!} position={[x, 0, z]} rotation-y={i * 2.4} scale={s} castShadow receiveShadow={!clear} />)}</>;
}

export function Shrubs({ at }: { at: Array<[x: number, z: number, r: number]> }) {
  shrubGeo ??= paint(new IcosahedronGeometry(1, 1), '#6f8c59');
  plain ??= leafMat();
  return <>{at.map(([x, z, r], i) => <mesh key={i} geometry={shrubGeo!} material={plain!} position={[x, r * 0.55, z]} rotation-y={i} scale={[r, r * 0.75, r]} castShadow receiveShadow />)}</>;
}

/** Deterministic pseudo-random numbers, so planting is the same on every visit. */
export function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Flat ground far wider than the haze, so its edge never shows. */
export function Ground({ x, z, y = 0, color, map }: { x: number; z: number; y?: number; color: string; map?: Texture }) {
  return (
    <mesh rotation-x={-Math.PI / 2} position={[x, y, z]} receiveShadow>
      <circleGeometry args={[4500, 48]} />
      <meshStandardMaterial color={color} map={map ?? null} roughness={1} />
    </mesh>
  );
}
