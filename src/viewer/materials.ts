import { DoubleSide, MeshStandardMaterial, type Plane } from 'three';

export interface Look { color: string; roughness?: number; metalness?: number; opacity?: number }

/** Material for the simplified models. Section cuts are closed by the model itself (house/SectionCap.tsx). */
export function massingMaterial(look: Look, clippingPlanes: Plane[]) {
  const see = look.opacity !== undefined && look.opacity < 1;
  return new MeshStandardMaterial({
    color: look.color, roughness: look.roughness ?? 0.85, metalness: look.metalness ?? 0,
    transparent: see, opacity: look.opacity ?? 1, depthWrite: !see, side: DoubleSide, clippingPlanes, clipShadows: true,
  });
}
