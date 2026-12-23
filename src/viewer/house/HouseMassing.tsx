import { useEffect, useMemo } from 'react';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ModelProps } from '../types';
import { massingMaterial } from '../materials';
import { boxes, roof, type Part } from './houseData';
import { houseFinishes } from './finishes';
import { SectionCap } from './SectionCap';

/** One mesh per material: hip roof, its timber soffit and eaves board, and the boxes of houseData. */
function useGeometry() {
  return useMemo(() => {
    const out = {} as Record<Part, BufferGeometry>;
    (Object.keys(boxes) as Part[]).forEach((part) => {
      const parts = boxes[part].map(([x0, y0, z0, x1, y1, z1]) => new BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
      if (parts.length) out[part] = mergeGeometries(parts)!;
    });
    const { x0, x1, z0, z1, y0, y, apex } = roof, half = (z1 - z0) / 2, zm = (z0 + z1) / 2;
    const [a, b, c, d, e, f] = [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0 + half, apex, zm], [x1 - half, apex, zm]];
    out.roof = new BufferGeometry();
    out.roof.setAttribute('position', new Float32BufferAttribute([d, c, f, d, f, e, b, a, e, b, e, f, a, d, e, c, b, f].flat(), 3));
    out.roof.computeVertexNormals();
    out.soffit = new BoxGeometry(x1 - x0 - 0.02, 0.04, z1 - z0 - 0.02).translate((x0 + x1) / 2, y0 + 0.02, zm);
    const board = (p0: number, p1: number, q0: number, q1: number) => new BoxGeometry(p1 - p0, y - y0, q1 - q0).translate((p0 + p1) / 2, (y0 + y) / 2, (q0 + q1) / 2);
    return { parts: out, eaves: mergeGeometries([board(x0, x1, z0, z0 + 0.05), board(x0, x1, z1 - 0.05, z1), board(x0, x0 + 0.05, z0, z1), board(x1 - 0.05, x1, z0, z1)])! };
  }, []);
}

export function HouseMassing({ finish, clippingPlanes }: ModelProps) {
  const scheme = houseFinishes[finish] ?? houseFinishes.clay;
  const mats = useMemo(() => Object.fromEntries((Object.keys(scheme) as Part[]).map((k) => [k, massingMaterial(scheme[k], clippingPlanes) as Material])) as Record<Part, Material>, [scheme, clippingPlanes]);
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats]);
  const { parts, eaves } = useGeometry();
  return (
    <group name="massing">
      {(Object.keys(parts) as Part[]).map((p) => <mesh key={p} name={p} geometry={parts[p]} material={mats[p]} castShadow={p !== 'glass' && p !== 'rail'} receiveShadow />)}
      <mesh geometry={eaves} material={mats.slab} castShadow receiveShadow />
      <SectionCap plane={clippingPlanes[0]} />
    </group>
  );
}
