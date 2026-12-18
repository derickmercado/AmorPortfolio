import type { TourShot, Vec3, ViewerConfig } from '../types';
import { RioMassing, RioSite } from './RioMassing';
import { DECK_TOP, deg, ENTRANCE, polar, VISITOR } from './layout';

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
  // her model's park runs about 340 m (x -20 → 325 on this site frame)
  glbViews: [
    { id: 'park', label: 'Whole site', position: [320, 210, 250], target: [150, 0, 8] },
    { id: 'top', label: 'Top', position: [27, 75, -20.9], target: [27, 0, -21] },
  ],
  sections: [],
  finishes: [
    { id: 'original', label: 'As rendered', original: true, note: 'Materials and setting approximated from her renders (pp. 5, 10, 13–15): timber cladding, black-framed glazing, terracotta canopies with white soffits, tiled roof deck, green walls and pink planter bench inside, painted walkway.' },
    { id: 'clay', label: 'White clay', original: true, note: 'Neutral massing, no materials.' },
  ],
  defaultFinish: 'original',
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
  maxDistance: 320,
  shadowExtent: 60,
  centre: [45, 0, 5],
  tour: {
    label: 'Walkthrough',
    shots,
    note: 'A slow look at the corners and rooms of the simplified model, traced from her floor plans (p.11). Furniture is indicative, placed where her plan draws it.',
    glbNote: 'A slow look at the corners and rooms of her own SketchUp model. Trees and bushes stand where she placed them; their shapes are drawn by this site, because her model uses render-only placeholders.',
  },
  feature: { kind: 'steps', label: 'Massing steps', view: 'steps', source: 'Massing steps and text from PDF p.10, applied to the simplified model.' },
  Massing: RioMassing,
  Site: RioSite,
  massingNote: 'The 45 m × 221 m site (9945 sqm) is printed in the PDF. The visitor’s center is traced from her floor plan (p.11) and sized from the arc lengths printed round it; heights are estimated from her sections, and furniture is indicative. The public bathroom is placed and sized by proportion from her site development plan (pp. 9, 17).',
};
