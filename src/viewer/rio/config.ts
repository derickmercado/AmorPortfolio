import type { ExploreDef, TourShot, Vec3, ViewerConfig } from '../types';
import { RioMassing, RioSite } from './RioMassing';
import { DECK_TOP, deg, ENTRANCE, polar, VISITOR } from './layout';
import { DECK_Y, DRUMS, PARK_Y, ROADS, ROOF_Y, SPOTS, STATUE } from './glbLayout';
import guide from './tour.json';
import type { GuideData } from '../tourPath';

const { admin, lobby, exhibit } = VISITOR;
const c: Vec3 = [27, 2.5, -21];
const eye = 1.6, deckEye = DECK_TOP + 1.6;
const at = (d: { x: number; z: number }, r: number, a: number, y: number) => polar(d, r, deg(a), y);
const door = ENTRANCE.point;
const desk = { x: lobby.x + 0.69, z: lobby.z - 2.67 };

/** The walkthrough: slow drifts past the corners and through the rooms, cutting between places. */
const shots: TourShot[] = [
  { id: 'street', label: 'From F. Concepcion', source: 'Street front with the painted walkway · renders pp. 5, 10',
    from: { position: [door.x - 3, eye, -1.5], target: [door.x, 3.5, -20] }, to: { position: [door.x - 1.5, eye, -7.5], target: [door.x + 0.5, 3.2, -21] } },
  { id: 'sign', label: 'Timber wing', source: 'Curved timber wall with the Rio Verde Center sign · render p.10, front elevation p.13',
    from: { position: at(admin, 13.5, 62, 1.5), target: at(admin, 7.5, 80, 2.8) }, to: { position: at(admin, 12.5, 78, 1.5), target: at(admin, 7.5, 66, 2.9) } },
  { id: 'entrance', label: 'Entrance', source: 'Glazed entrance between the two drums · floor plan p.11',
    from: { position: [door.x - 1.6, eye, door.z + 7], target: [door.x, 1.9, door.z] }, to: { position: [door.x - 0.4, eye, door.z + 2.6], target: [door.x + 0.5, 1.8, door.z - 1] } },
  { id: 'reception', label: 'Reception / Information Desk', source: 'Floor plan p.11, reception render p.14',
    from: { position: [door.x + 0.9, eye, door.z - 0.9], target: [desk.x, 1.6, desk.z - 1] }, to: { position: [door.x + 1.9, eye, door.z - 1.9], target: [desk.x, 2.1, desk.z - 1.2] } },
  { id: 'admin', label: 'Administrative wing', source: 'Offices round a planted court · floor plan p.11',
    from: { position: at(admin, 6.4, -8, eye), target: at(admin, 3, 160, 1.6) }, to: { position: at(admin, 5.4, 22, eye), target: at(admin, 3, 200, 1.8) } },
  { id: 'conference', label: 'Conference Room', source: 'Floor plan p.11',
    from: { position: at(admin, 2.1, 118, eye), target: at(admin, 6, 121, 0.9) }, to: { position: at(admin, 3.2, 122, eye), target: at(admin, 6.2, 114, 0.9) } },
  { id: 'exhibition', label: 'Exhibition Area', source: 'Floor plan p.11, exhibition render p.14',
    from: { position: at(exhibit, 6.7, -92, eye), target: at(exhibit, 4.9, -35, 1.8) }, to: { position: at(exhibit, 6.7, -70, eye), target: at(exhibit, 4.9, -5, 1.7) } },
  { id: 'planter', label: 'Planter under the skylight', source: 'Interior render p.14',
    from: { position: at(exhibit, 5.4, 150, 1.4), target: [exhibit.x, 1.6, exhibit.z] }, to: { position: at(exhibit, 4.4, 165, 1.3), target: [exhibit.x, 3.6, exhibit.z] } },
  { id: 'lounge', label: 'Resting Lounge', source: 'Floor plan p.11',
    from: { position: at(exhibit, 2.8, 20, eye), target: at(exhibit, 6.2, 92, 0.9) }, to: { position: at(exhibit, 3.0, 45, eye), target: at(exhibit, 6.2, 78, 0.9) } },
  { id: 'charging', label: 'Wi-Fi / Charging Station', source: 'Floor plan p.11',
    from: { position: at(exhibit, 2.6, -20, eye), target: at(exhibit, 4.8, 165, 0.8) }, to: { position: at(exhibit, 2.6, 10, eye), target: at(exhibit, 4.8, 155, 0.8) } },
  { id: 'stair', label: 'Curved stair', source: 'External stair to the roof deck · roof deck plan p.11, right elevation p.13',
    from: { position: at(exhibit, 13, 82, 1.6), target: at(exhibit, 8.2, 30, 2.8) }, to: { position: at(exhibit, 12, 62, 1.8), target: at(exhibit, 8.2, 10, 3.6) } },
  { id: 'deck', label: 'Roof deck', source: 'Roof deck plan p.11, renders p.15',
    from: { position: at(exhibit, 6.4, 205, deckEye), target: at(exhibit, 1, 90, DECK_TOP + 1) }, to: { position: at(exhibit, 6.4, 240, deckEye), target: at(exhibit, 1, 120, DECK_TOP + 1.2) } },
  { id: 'deck-edge', label: 'Roof deck over the street', source: 'Render p.15',
    from: { position: at(exhibit, 5.6, 70, deckEye), target: at(exhibit, 16, 150, 1.5) }, to: { position: at(exhibit, 6.2, 95, deckEye), target: at(exhibit, 16, 160, 1.5) } },
  { id: 'aerial', label: 'The visitor’s center', source: 'Simplified model of her design',
    from: { position: [44, 12, 2], target: c }, to: { position: [58, 30, 22], target: c }, seconds: 8 },
];

/* ------------------------------------------------ with her own model (GLB) */

const g = DRUMS, sp = SPOTS, eyeIn = 1.6, eyeDeck = DECK_Y + 1.6;
const P = (x: number, y: number, z: number): Vec3 => [x, y, z];
/** Middle of her building, for the overall views. */
const mid: Vec3 = [27, 3, -21];

/** Six views. "Massing" does not apply to her model, so its place goes to a view of the back. */
const glbViews = [
  // matches the angle of her render on p.5: from above F. Concepcion, south-east of the glass drum, looking up the street
  { id: 'perspective', label: 'Perspective', position: P(63, 19, 1), target: P(26, 3.5, -18) },
  // standing across F. Concepcion: the RIO VERDE CENTER sign on the timber drum and the glazed entrance beside it
  { id: 'front', label: 'From F. Concepcion', position: P(22, 2.4, -3.4), target: P(23.6, 2.6, -20) },
  { id: 'left', label: 'From A. Mabini', position: P(-14, 9, -8), target: P(26, 2, -21) },
  { id: 'top', label: 'Top', position: P(27, 78, -21.9), target: P(27, 0, -22) },
  // the whole park and her plot: about 330 m of model, framed to the right of the open views panel
  { id: 'park', label: 'Whole site', position: P(112, 255, 315), target: P(118, 0, -25) },
  { id: 'steps', label: 'From the north', position: P(36, 14, -58), target: P(27, 3, -21) },
];

/** Fourteen stops through her model, each framed on what its title names. */
const glbShots: TourShot[] = [
  { id: 'street', label: 'From F. Concepcion', source: 'Street front with the painted walkway · renders pp. 5, 10',
    from: { position: P(14, eyeIn + 0.3, -5.4), target: P(22, 2.8, -19) }, to: { position: P(21, eyeIn + 0.3, -5.6), target: P(25, 2.6, -20) } },
  { id: 'sign', label: 'Timber wing', source: 'Curved timber wall with the Rio Verde Center sign · render p.10, front elevation p.13',
    from: { position: P(26.5, eyeIn, -10.5), target: P(sp.sign.x, 2.9, sp.sign.z) }, to: { position: P(24, eyeIn, -11), target: P(sp.sign.x - 0.6, 3.0, sp.sign.z) } },
  { id: 'entrance', label: 'Entrance', source: 'Glazed entrance between the two drums · floor plan p.11',
    from: { position: P(25.6, eyeIn, -14.5), target: P(sp.door.x, 2, sp.door.z) }, to: { position: P(26.2, eyeIn, -18.6), target: P(sp.door.x + 0.2, 1.9, sp.door.z - 2) } },
  { id: 'reception', label: 'Reception / Information Desk', source: 'Floor plan p.11, reception render p.14',
    from: { position: P(27.1, eyeIn, -23.0), target: P(sp.desk.x, 2.1, sp.desk.z) }, to: { position: P(27.5, eyeIn, -24.2), target: P(sp.desk.x, 2.3, sp.desk.z) } },
  { id: 'admin', label: 'Administrative wing', source: 'Offices round a planted court · floor plan p.11',
    from: { position: P(22.4, eyeIn, -24.2), target: P(sp.court.x, 1.2, sp.court.z) }, to: { position: P(21.6, eyeIn, -26.4), target: P(sp.court.x, 1.5, sp.court.z + 0.5) } },
  { id: 'conference', label: 'Conference Room', source: 'Floor plan p.11',
    from: { position: P(17.7, eyeIn, -15.7), target: P(sp.conference.x - 1, 0.8, sp.conference.z - 0.5) }, to: { position: P(17.5, eyeIn, -16.5), target: P(sp.conference.x - 2, 0.9, sp.conference.z - 0.2) } },
  { id: 'exhibition', label: 'Exhibition Area', source: 'Floor plan p.11, exhibition render p.14',
    from: { position: P(34.2, eyeIn, -20.2), target: P(sp.exhibits.x, 1.6, sp.exhibits.z) }, to: { position: P(35.4, eyeIn, -21.2), target: P(sp.exhibits.x + 0.6, 1.6, sp.exhibits.z + 0.8) } },
  { id: 'planter', label: 'Planter under the skylight', source: 'Interior render p.14',
    from: { position: P(32.0, 1.5, -24.4), target: P(sp.planter.x, 1.0, sp.planter.z) }, to: { position: P(32.6, 1.4, -24.0), target: P(sp.planter.x, 3.0, sp.planter.z) } },
  { id: 'lounge', label: 'Resting Lounge', source: 'Armchairs along the glass · floor plan p.11',
    from: { position: P(35.2, eyeIn, -20.6), target: P(sp.lounge.x, 0.7, sp.lounge.z) }, to: { position: P(35.8, eyeIn, -20.0), target: P(sp.lounge.x + 0.4, 0.7, sp.lounge.z - 0.6) } },
  { id: 'charging', label: 'Wi-Fi / Charging Station', source: 'Curved charging counter · floor plan p.11',
    from: { position: P(36.8, eyeIn, -21.4), target: P(sp.charging.x, 0.8, sp.charging.z) }, to: { position: P(36.6, eyeIn, -20.6), target: P(sp.charging.x - 0.4, 0.8, sp.charging.z + 0.4) } },
  { id: 'stair', label: 'Curved stair', source: 'External stair to the roof deck · roof deck plan p.11, right elevation p.13',
    from: { position: P(52, 1.8, -12), target: P(sp.stair.x, 2.4, sp.stair.z) }, to: { position: P(52.5, 2.2, -16), target: P(sp.stair.x - 0.5, 3.4, sp.stair.z - 1) } },
  { id: 'deck', label: 'Roof deck', source: 'Roof deck plan p.11, renders p.15',
    from: { position: P(29.8, eyeDeck, -16.6), target: P(g.exhibit.x + 1, DECK_Y + 2.4, g.exhibit.z - 2) }, to: { position: P(30.6, eyeDeck, -15.8), target: P(g.exhibit.x + 2, DECK_Y + 2.8, g.exhibit.z - 2.5) } },
  { id: 'deck-edge', label: 'Roof deck over the street', source: 'Render p.15',
    from: { position: P(32.4, eyeDeck, -15.9), target: P(20, 2.2, -7) }, to: { position: P(31.4, eyeDeck, -16.6), target: P(14, 2.2, -8) } },
  { id: 'aerial', label: 'The visitor’s center', source: 'Her SketchUp model',
    from: { position: P(52, 14, 4), target: mid }, to: { position: P(64, 30, 22), target: mid }, seconds: 8 },
];

/** Information points on her model: each moves the camera to a view of what it names. */
const fc = (ROADS.concepcion.z0 + ROADS.concepcion.z1) / 2, aj = (ROADS.alcalde.z0 + ROADS.alcalde.z1) / 2, am = (ROADS.mabini.x0 + ROADS.mabini.x1) / 2;
const glbInfoPoints = [
  { id: 'admin', position: P(g.admin.x - 2, ROOF_Y + 0.8, g.admin.z), title: 'Administrative Office', source: 'Proposed Visitor’s Center Floor Plan, p.11',
    view: { position: P(22.4, eyeIn, -24.2), target: P(sp.court.x, 1.2, sp.court.z) } },
  { id: 'reception', position: P(g.lobby.x, ROOF_Y + 0.8, g.lobby.z), title: 'Reception/Information Desk', source: 'Proposed Visitor’s Center Floor Plan, p.11',
    view: { position: P(27.4, eyeIn, -23.8), target: P(sp.desk.x, 1.5, sp.desk.z) } },
  { id: 'exhibition', position: P(g.exhibit.x + 3, ROOF_Y + 0.8, g.exhibit.z - 2), title: 'Exhibition Area', source: 'Proposed Visitor’s Center Floor Plan, p.11',
    view: { position: P(34.6, eyeIn, -20.4), target: P(sp.exhibits.x, 1.6, sp.exhibits.z) } },
  { id: 'deck', position: P(g.exhibit.x - 2, DECK_Y + 1.4, g.exhibit.z + 2), title: 'Roof Deck', source: 'Roof Deck Floor Plan, p.11',
    view: { position: P(30.6, eyeDeck, -16.2), target: P(g.exhibit.x + 1, DECK_Y + 0.8, g.exhibit.z - 2) } },
  // her round public bathroom with its planted core, and her long fountain pool (site plan p.9, legend p.8)
  { id: 'bath', position: P(52.5, 5.2, 13.8), title: 'Public Bathroom', source: 'Site elevation legend 4, p.8',
    view: { position: P(66, 15, 34), target: P(52.5, 1.5, 13.8) } },
  { id: 'fountain', position: P(99, 2.2, 9), title: 'Fountain', source: 'Site elevation legend 5, p.8',
    view: { position: P(112, 16, 36), target: P(99, 1, 9) } },
  { id: 'site', position: P(165, 0.6, 8.5), title: 'Site', value: '9945 SQM', source: 'Location & vicinity maps, p.6',
    view: { position: P(112, 255, 315), target: P(118, 0, -25) } },
  { id: 'length', position: P(165, 0.4, ROADS.alcalde.z0 - 0.6), title: 'Site length', value: '221 m', source: 'Site development plan, p.9',
    view: { position: P(112, 255, 315), target: P(118, 0, -25) } },
  { id: 'width', position: P(318, 0.4, 8.5), title: 'Site width', value: '45 m', source: 'Site development plan, p.9',
    view: { position: P(355, 60, 50), target: P(318, 0, 8.5) } },
  { id: 'mabini', position: P(am, 0.3, 10), title: 'A. Mabini Street', source: 'Site development plan, p.9',
    view: { position: P(28, 30, 40), target: P(am, 0, 6) } },
  { id: 'alcalde', position: P(120, 0.3, aj), title: 'Alcalde Jose', source: 'Site development plan, p.9',
    view: { position: P(120, 26, 62), target: P(120, 0, aj) } },
  { id: 'conception', position: P(70, 0.3, fc), title: 'F. Concepcion', source: 'Site development plan, p.9',
    view: { position: P(78, 22, 22), target: P(62, 0, fc) } },
];

/**
 * Free exploring of her model, instead of the walkthrough. Rooms come from the walkthrough's
 * stops; places in the park follow the legend of her site plan (pp. 8-9).
 */
// Park stops stand on her park's raised ground (1.46 m) at eye level, facing what they name;
// the statue's plaza at the west end is at street level. "Into the park" starts at the foot of the
// stepped terrace from F. Concepcion at x 46.5-58.5.
const onPark = PARK_Y + eyeIn;
const park = (id: string, label: string, at: Vec3, lookAt: Vec3) => ({ id, label, group: 'park' as const, position: at, look: lookAt });
// where exploring starts differs from the walkthrough's camera: at the foot of the curved stair
// (it climbs north round the glass drum, from about 0.3 m to the deck at 4.05 m), so you can walk up it
const exploreAt: Record<string, { position: Vec3; look: Vec3 }> = {
  stair: { position: P(44.4, eyeIn + 0.3, -14.6), look: P(46.2, 3.0, -19) },
};
const glbExplore: ExploreDef = {
  start: 'street',
  doors: [[sp.door.x, sp.door.z, 1.6]],   // her glazed entrance doors are drawn closed
  places: [
    ...glbShots.filter((s) => s.id !== 'aerial').map((s) => ({ id: s.id, label: s.label, group: 'building' as const, position: exploreAt[s.id]?.position ?? s.from.position, look: exploreAt[s.id]?.look ?? s.from.target })),
    park('park-walk', 'Into the park', P(52, eyeIn, -3.6), P(52, 2.4, 4)),
    park('plaza', 'Plaza (statue)', P(17, eyeIn, 4.8), P(STATUE.x, 6.0, STATUE.z)),
    park('bath', 'Public bathroom', P(52, onPark, 3.4), P(52, PARK_Y + 1.1, 8.3)),
    park('fountain', 'Fountain', P(96, onPark, 1.8), P(104, PARK_Y + 0.9, 10)),
    park('playground', 'Playground', P(171, onPark, 3.6), P(178, PARK_Y + 1.4, 11)),
    park('recreation', 'Recreational area', P(276, onPark, 3), P(284, PARK_Y + 0.6, 12)),
  ],
  note: 'Walk anywhere in her model and the park. Walls and glass stop you, except at doors; turn on walking through walls to reach rooms behind closed doors. Streets, neighbours and trees are drawn by this site.',
};

export const rioViewer: ViewerConfig = {
  slug: 'rio-verde-center',
  glb: '/models/rio-verde-center.glb',
  defaultView: 'perspective',
  views: [
    { id: 'perspective', label: 'Perspective', position: [62, 24, 14], target: c },
    { id: 'front', label: 'From F. Concepcion', position: [27, 5, 22], target: [27, 3, -21] },
    { id: 'left', label: 'From A. Mabini', position: [-22, 8, -21], target: [27, 3, -21] },
    { id: 'top', label: 'Top', position: [27, 75, -20.9], target: [27, 0, -21] },
    { id: 'park', label: 'Whole site', position: [150, 130, 175], target: [105, 0, 15] },
    { id: 'steps', label: 'Massing', position: [62, 34, 24], target: [27, 2, -21] },
  ],
  glbViews,
  sections: [],
  finishes: [
    { id: 'original', label: 'As rendered', original: true, note: 'Materials and setting approximated from her renders (pp. 5, 10, 13–15): timber cladding, black-framed glazing, terracotta canopies with white soffits, tiled roof deck, green walls and pink planter bench inside, painted walkway.' },
    { id: 'clay', label: 'White clay', original: true, note: 'Neutral massing, no materials.' },
  ],
  defaultFinish: 'original',
  glbInfoPoints,
  explore: glbExplore,
  guide: guide as unknown as GuideData,
  infoPoints: [
    { id: 'admin', position: [admin.x - 3, 5.2, admin.z], title: 'Administrative Office', source: 'Proposed Visitor’s Center Floor Plan, p.11' },
    { id: 'reception', position: [lobby.x, 5.0, lobby.z], title: 'Reception/Information Desk', source: 'Proposed Visitor’s Center Floor Plan, p.11' },
    { id: 'exhibition', position: [exhibit.x + 3, 5.2, exhibit.z + 2], title: 'Exhibition Area', source: 'Proposed Visitor’s Center Floor Plan, p.11' },
    { id: 'deck', position: [exhibit.x - 3, 7.9, exhibit.z - 2], title: 'Roof Deck', source: 'Roof Deck Floor Plan, p.11' },
    { id: 'bath', position: [57.5, 4, 23], title: 'Public Bathroom', source: 'Site elevation legend 4, p.8' },
    { id: 'fountain', position: [88, 0.9, 22], title: 'Fountain', source: 'Site elevation legend 5, p.8' },
    { id: 'site', position: [140, 0.2, 22.5], title: 'Site', value: '9945 SQM', source: 'Location & vicinity maps, p.6' },
    { id: 'length', position: [190, 0.2, 44], title: 'Site length', value: '221 m', source: 'Site development plan, p.9' },
    { id: 'width', position: [221, 0.2, 30], title: 'Site width', value: '45 m', source: 'Site development plan, p.9' },
    { id: 'mabini', position: [-5, 0.2, 18], title: 'A. Mabini Street', source: 'Site development plan, p.9' },
    { id: 'alcalde', position: [120, 0.2, 49], title: 'Alcalde Jose', source: 'Site development plan, p.9' },
    { id: 'conception', position: [70, 0.2, -4], title: 'F. Concepcion', source: 'Site development plan, p.9' },
  ],
  minDistance: 10,
  maxDistance: 460,
  shadowExtent: 60,
  centre: [45, 0, 5],
  tour: {
    label: 'Walkthrough',
    shots,
    glbShots,
    note: 'A slow look at the corners and rooms of the simplified model, traced from her floor plans (p.11). Furniture is indicative, placed where her plan draws it.',
    glbNote: 'A slow look at the corners and rooms of her own SketchUp model. Trees and bushes stand where she placed them; their shapes, the streets and the neighbouring blocks are drawn by this site, because her export leaves them out.',
  },
  feature: { kind: 'steps', label: 'Massing steps', view: 'steps', source: 'Massing steps and text from PDF p.10, applied to the simplified model.' },
  Massing: RioMassing,
  Site: RioSite,
  massingNote: 'The 45 m × 221 m site (9945 sqm) is printed in the PDF. The visitor’s center is traced from her floor plan (p.11) and sized from the arc lengths printed round it; heights are estimated from her sections, and furniture is indicative. The public bathroom is placed and sized by proportion from her site development plan (pp. 9, 17).',
};
