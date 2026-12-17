import { useEffect, useMemo } from 'react';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, type Material } from 'three';
import type { ModelProps } from '../types';
import { massingMaterial, type Look } from '../materials';
import { boxes, roof, stair, type Box, type Part } from './houseData';
import { houseFinishes } from './finishes';

function BoxMesh({ box, material }: { box: Box; material: Material }) {
  const [x0, y0, z0, x1, y1, z1] = box;
  return (
    <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} material={material} castShadow receiveShadow>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
    </mesh>
  );
}

/** Hip roof as four sloped faces plus a flat soffit underneath. */
function useRoofGeometry() {
  return useMemo(() => {
    const { x0, x1, z0, z1, y } = roof.eave;
    const half = (z1 - z0) / 2;
    const zm = (z0 + z1) / 2;
    const r0 = x0 + half, r1 = x1 - half; // ridge ends (equal pitch all round)
    const Y = roof.apexY;
    const p = {
      a: [x0, y, z0], b: [x1, y, z0], c: [x1, y, z1], d: [x0, y, z1],
      e: [r0, Y, zm], f: [r1, Y, zm],
    } as const;
    const tris = [
      p.d, p.c, p.f, p.d, p.f, p.e, // front slope
      p.b, p.a, p.e, p.b, p.e, p.f, // rear slope
      p.a, p.d, p.e,                // left hip
      p.c, p.b, p.f,                // right hip
    ];
    const top = new BufferGeometry();
    top.setAttribute('position', new Float32BufferAttribute(tris.flat(), 3));
    top.computeVertexNormals();
    const soffit = new BoxGeometry(x1 - x0, 0.05, z1 - z0);
    soffit.translate((x0 + x1) / 2, y - 0.025, zm);
    const fascia = new BoxGeometry(x1 - x0 + 0.02, 0.22, z1 - z0 + 0.02);
    fascia.translate((x0 + x1) / 2, y - 0.11, zm);
    return { top, soffit, fascia };
  }, []);
}

export function HouseMassing({ finish, clippingPlanes }: ModelProps) {
  const scheme = houseFinishes[finish] ?? houseFinishes.clay;
  const materials = useMemo(() => {
    const out = {} as Record<Part, Material>;
    (Object.keys(scheme) as Part[]).forEach((k) => { out[k] = massingMaterial(scheme[k] as Look, clippingPlanes); });
    return out;
  }, [scheme, clippingPlanes]);
  useEffect(() => () => Object.values(materials).forEach((m) => m.dispose()), [materials]);
  const roofGeo = useRoofGeometry();

  return (
    <group name="massing">
      {(Object.keys(boxes) as Part[]).flatMap((part) =>
        boxes[part].map((b, i) => <BoxMesh key={`${part}-${i}`} box={b} material={materials[part]} />),
      )}
      {stair.map((b, i) => <BoxMesh key={`stair-${i}`} box={b} material={materials.interior} />)}
      <mesh geometry={roofGeo.top} material={materials.roof} castShadow receiveShadow />
      <mesh geometry={roofGeo.soffit} material={materials.soffit} castShadow receiveShadow />
      <mesh geometry={roofGeo.fascia} material={materials.trim} castShadow />
    </group>
  );
}
