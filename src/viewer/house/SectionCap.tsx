import { useMemo } from 'react';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, MeshBasicMaterial, type Plane } from 'three';
import { boxes, roof, type Box, type Part } from './houseData';

type V2 = [number, number];
const SOLID: Part[] = ['base', 'wall', 'stone', 'interior', 'slab', 'column', 'door'];
const ROOF: { v: [number, number, number][]; e: [number, number][] } = (() => {
  const { x0, x1, z0, z1, y0, y, apex } = roof, h = (z1 - z0) / 2, zm = (z0 + z1) / 2;
  return {
    v: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], [x0 + h, apex, zm], [x1 - h, apex, zm]],
    e: [[0, 1], [1, 2], [2, 3], [3, 0], [0, 4], [1, 5], [2, 6], [3, 7], [4, 5], [5, 6], [6, 7], [7, 4], [4, 8], [7, 8], [5, 9], [6, 9], [8, 9]],
  };
})();

/** Closes a section cut: every solid the plane crosses is filled with one dark tone, as in the drawn sections. */
export function SectionCap({ plane }: { plane: Plane | undefined }) {
  const axis = plane ? [plane.normal.x, plane.normal.y, plane.normal.z].findIndex((n) => n !== 0) : -1;
  const at = plane ? plane.constant : 0;
  const mat = useMemo(() => new MeshBasicMaterial({ color: '#4a4541', side: DoubleSide, toneMapped: false }), []);
  const geo = useMemo(() => {
    const g = new BufferGeometry(), pos: number[] = [];
    if (axis < 0) return g;
    const [u, v] = [0, 1, 2].filter((k) => k !== axis), c = at + 0.002;   // just in front of the cut faces
    const put = (p: V2) => { const q = [0, 0, 0]; q[axis] = c; q[u] = p[0]; q[v] = p[1]; pos.push(...q); };
    for (const part of SOLID) for (const b of boxes[part] as Box[]) {
      if (at <= b[axis] || at >= b[axis + 3]) continue;
      const o = 0.012, [a, d, e, f] = [b[u] - o, b[v] - o, b[u + 3] + o, b[v + 3] + o];   // a hair over, so no light shows between parts
      ([[a, d], [e, d], [e, f], [a, d], [e, f], [a, f]] as V2[]).forEach(put);
    }
    // the roof: where its edges cross the plane, in order round their middle
    const pts: V2[] = [];
    for (const [i, j] of ROOF.e) { const p = ROOF.v[i], q = ROOF.v[j]; if ((p[axis] - at) * (q[axis] - at) >= 0) continue; const t = (at - p[axis]) / (q[axis] - p[axis]); pts.push([p[u] + (q[u] - p[u]) * t, p[v] + (q[v] - p[v]) * t]); }
    if (pts.length > 2) {
      const m = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]);
      pts.sort((p, q) => Math.atan2(p[1] - m[1], p[0] - m[0]) - Math.atan2(q[1] - m[1], q[0] - m[0]));
      for (let i = 1; i + 1 < pts.length; i++) [pts[0], pts[i], pts[i + 1]].forEach(put);
    }
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    return g;
  }, [axis, at]);
  return axis < 0 ? null : <mesh geometry={geo} material={mat} frustumCulled={false} />;
}
