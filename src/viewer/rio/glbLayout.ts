import type { Vec3 } from '../types';

/**
 * Where things are in her own SketchUp model (public/models/rio-verde-center.glb), in the site
 * frame used by the viewer (metres, y up). Read off the model itself: drum outlines fitted to its
 * glass, timber and roof faces, rooms and furniture from a plan cut at 2.6 m. Her model sits 2–3 m
 * from the traced massing model (layout.ts), so views, walkthrough stops and information points
 * for her model use these positions.
 *
 * Streets (her export leaves them out; positions from the gaps her plot and park leave, PDF p.9):
 * F. Concepcion runs along x between her visitor's center plot (z -11.5) and the park (z -4.6);
 * Alcalde Jose south of the park (z > 22); A. Mabini west of both (x < 3).
 */
export const DRUMS = {
  admin: { x: 16.9, z: -22.8, r: 7.8 },    // timber drum: offices round a planted court
  lobby: { x: 28.4, z: -27.6, r: 4.8 },    // reception lobe, north of the entrance
  exhibit: { x: 35.4, z: -20.9, r: 7.9 },  // glass drum: exhibition, lounge, charging
};
export const PLAZA_Y = 0.26;   // top of her paving round the building
export const DECK_Y = 4.1;     // roof deck floor
export const ROOF_Y = 7.6;
export const ROOF_TOP = 7.44;   // top face of her roof discs (the rim stands a little higher)

export const SPOTS = {
  door: { x: 26.6, z: -22.2 },          // glazed entrance, facing the street (south-south-east)
  sign: { x: 20.8, z: -16.0 },          // RIO VERDE CENTER lettering on the timber drum
  desk: { x: 27.9, z: -29.1 },          // curved reception desk between the green walls
  court: { x: 16.7, z: -22.8 },         // planted court of the administrative wing
  conference: { x: 16.1, z: -17.1 },    // conference table
  sofa: { x: 31.4, z: -19.5 },          // blue curved lounge sofa
  planter: { x: 36.1, z: -20.8 },       // pink planter bench under the skylight
  exhibits: { x: 39.3, z: -25.4 },      // exhibition boards and cases, north-east wall
  charging: { x: 40.4, z: -16.8 },      // small tables along the south-east glass
  stair: { x: 46.2, z: -19.3 },         // curved external stair to the roof deck
};

export const ROADS = {
  concepcion: { z0: -11.3, z1: -4.8 },
  alcalde: { z0: 22.4, z1: 30.4 },
  mabini: { x0: -8.6, x1: 2.6 },
  x0: -70, x1: 335,                      // F. Concepcion and Alcalde Jose run the length of the park
};

/** Lines the main views look along: trees are kept out of these corridors. */
export const SIGHT_LINES: Array<{ from: Vec3; to: Vec3; width: number }> = [
  { from: [63, 19, 1], to: [26, 3.5, -18], width: 10 },     // default view (render p.5)
  { from: [22, 2, -3], to: [23.5, 2.4, -20], width: 9 },  // from F. Concepcion: sign and entrance
  { from: [26, 1.6, -8], to: [26.6, 1.6, -22], width: 5 }, // entrance approach
  { from: [14, 1.9, -5.4], to: [25, 2.6, -20], width: 7 },  // walkthrough stop 01
  { from: [58, 22, 13], to: [27, 3, -21], width: 10 },     // walkthrough stop 14, the aerial
];
