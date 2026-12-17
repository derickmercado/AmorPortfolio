import { DoubleSide, MeshStandardMaterial, type Plane, type Texture } from 'three';

export interface Look {
  color: string;
  roughness?: number;
  metalness?: number;
  opacity?: number;
  map?: Texture;
  envMapIntensity?: number;
}

/**
 * Standard material for massing parts. Rendered double-sided with back faces
 * darkened, so when a section plane cuts a wall the hollow reads as a dark poché.
 */
export function massingMaterial(look: Look, clippingPlanes: Plane[]) {
  const m = new MeshStandardMaterial({
    color: look.color,
    roughness: look.roughness ?? 0.85,
    metalness: look.metalness ?? 0,
    transparent: look.opacity !== undefined && look.opacity < 1,
    opacity: look.opacity ?? 1,
    side: DoubleSide,
    clippingPlanes,
    clipShadows: true,
    map: look.map ?? null,
    envMapIntensity: look.envMapIntensity ?? 1,
  });
  if (!m.transparent) {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.24);',
      );
    };
    m.customProgramCacheKey = () => 'massing-poche';
  }
  return m;
}
