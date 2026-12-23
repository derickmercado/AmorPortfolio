import { CatmullRomCurve3, Vector3 } from 'three';

/** A stop of the guided tour: where the camera stands and what it looks at. */
export interface GuideStop { id: string; label: string; caption: string; position: [number, number, number]; look: [number, number, number]; aerial?: boolean; /** Where to look on a tall, narrow screen, if not at `look`. */ lookNarrow?: [number, number, number] }
export interface GuideData { stops: GuideStop[]; routes: Record<string, number[][]> }

/**
 * The points the camera passes from stop `from` to stop `to`: each stop between them and the
 * route points of every leg (stored for the forward direction, reversed when going back).
 */
export function routePoints(data: GuideData, from: number, to: number): Vector3[] {
  const pts: Vector3[] = [new Vector3(...data.stops[from].position)];
  const dir = to > from ? 1 : -1;
  for (let i = from; i !== to; i += dir) {
    const a = data.stops[i], b = data.stops[i + dir];
    const fwd = dir > 0 ? data.routes[`${a.id}>${b.id}`] : data.routes[`${b.id}>${a.id}`];
    const leg = (fwd ?? []).map((p) => new Vector3(p[0], p[1], p[2]));
    if (dir < 0) leg.reverse();
    pts.push(...leg, new Vector3(...b.position));
  }
  return pts;
}

/** The smooth camera path through those points (centripetal, so it does not overshoot corners). */
export function routeCurve(points: Vector3[]) {
  return new CatmullRomCurve3(points, false, 'centripetal');
}

/** About two seconds a move; longer routes get a little more, up to three. */
export const routeSeconds = (length: number) => Math.min(3, Math.max(1.8, 1.5 + length / 45));
