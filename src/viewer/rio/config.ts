import type { Vec3, ViewerConfig, WalkPlace } from '../types';
import type { GuideData } from '../tourPath';
import { RioSite } from './RioSite';
import { DECK_Y, DRUMS, PARK_Y, ROADS, SPOTS, STATUE } from './glbLayout';
import guide from './tour.json';

const { admin, lobby, exhibit } = DRUMS, sp = SPOTS, eye = 1.6;
const mid: Vec3 = [27, 3, -21];
const fc = (ROADS.concepcion.z0 + ROADS.concepcion.z1) / 2, aj = (ROADS.alcalde.z0 + ROADS.alcalde.z1) / 2, am = (ROADS.mabini.x0 + ROADS.mabini.x1) / 2;
const site = { position: [112, 255, 315] as Vec3, target: [118, 0, -25] as Vec3 };

const onPark = PARK_Y + eye, floor = 0.42;
const places: WalkPlace[] = [
  { id: 'entrance', label: 'Entrance', position: [26.5, eye, -14.6], look: [26.6, 2, -22.2], zone: [26.6, 0.3, -17.6, 3.4] },
  { id: 'reception', label: 'Reception', position: [27.1, floor + eye, -23.4], look: [27.9, 2.0, -29.1], zone: [lobby.x, floor, lobby.z, 5] },
  { id: 'exhibition', label: 'Exhibition Area', position: [33.4, floor + eye, -22.7], look: [39.2, 1.8, -25.3], zone: [exhibit.x, floor, exhibit.z, 7.8] },
  { id: 'conference', label: 'Conference Room', position: [17.7, floor + eye, -15.9], look: [15.1, 1.2, -17.6], zone: [sp.conference.x, floor, sp.conference.z, 2.6] },
  { id: 'deck', label: 'Roof deck', position: [29.8, DECK_Y + eye, -16.6], look: [36.4, 6.3, -22.9], zone: [exhibit.x, DECK_Y, exhibit.z, 9.5] },
  { id: 'plaza', label: 'Plaza (statue)', position: [17, eye, 4.8], look: [STATUE.x, STATUE.top - 2.5, STATUE.z], zone: [1, 0.3, 4.8, 17] },
  { id: 'bath', label: 'Public bathroom', position: [52, onPark, 3.4], look: [52, PARK_Y + 1.1, 8.3], zone: [52.5, PARK_Y, 11, 11] },
  { id: 'playground', label: 'Playground', position: [171, onPark, 3.6], look: [178, PARK_Y + 1.4, 11], zone: [178, PARK_Y, 9, 14] },
];

/** The exported SketchUp model, with the streets, neighbours and planting drawn round it (RioSite). */
export const rioViewer: ViewerConfig = {
  slug: 'rio-verde-center',
  model: '/models/rio-verde-center.glb',
  views: [
    // the angle of the render on p.5: from above F. Concepcion, south-east of the glass drum
    { id: 'perspective', label: 'Perspective', position: [63, 19, 1], target: [26, 3.5, -18] },
    // across F. Concepcion: the RIO VERDE CENTER sign and the glazed entrance beside it
    { id: 'front', label: 'From F. Concepcion', position: [22, 2.3, -5.9], target: [21.2, 2.7, -20] },
    { id: 'left', label: 'From A. Mabini', position: [-14, 9, -8], target: [26, 2, -21] },
    { id: 'north', label: 'From the north', position: [36, 14, -58], target: mid },
    { id: 'top', label: 'Top', position: [27, 78, -21.9], target: [27, 0, -22] },
    { id: 'park', label: 'Whole site', ...site },
  ],
  points: [
    { id: 'reception', position: [26.6, 2.9, -21.7], title: 'Reception', source: 'Reception/Information Desk, Proposed Visitor’s Center Floor Plan', view: { position: [27.4, eye + 0.2, -23.8], target: [sp.desk.x, 1.6, sp.desk.z] } },
    { id: 'exhibition', position: [exhibit.x + 4.2, 2.6, exhibit.z + 7], title: 'Exhibition Area', source: 'Proposed Visitor’s Center Floor Plan', view: { position: [33.4, 1.8, -22.7], target: [39.2, 1.75, -25.3] } },
    { id: 'admin', position: [admin.x + 1.6, 3, admin.z + 7.95], title: 'Administrative Office', source: 'Proposed Visitor’s Center Floor Plan', view: { position: [22.4, eye + 0.2, -24.2], target: [sp.court.x, 1.3, sp.court.z] } },
    { id: 'deck', position: [exhibit.x + 6.4, DECK_Y + 1.1, exhibit.z + 4.6], title: 'Roof Deck', source: 'Roof Deck Floor Plan', view: { position: [30.6, DECK_Y + eye, -16.2], target: [exhibit.x + 1, DECK_Y + 0.8, exhibit.z - 2] } },
    { id: 'bath', position: [52.5, 5, 9.5], title: 'Public Bathroom', source: 'Site elevation, legend 4', view: { position: [58, 36, 32], target: [52.5, 1.5, 11] } },
    { id: 'fountain', position: [99, 2, 9], title: 'Fountain', source: 'Site elevation, legend 5', view: { position: [102, 40, 26], target: [99, 1, 9] } },
    { id: 'site', position: [165, PARK_Y + 0.1, 8.5], title: 'Site', value: '9945 SQM', source: 'Location & vicinity maps', view: site },
    { id: 'length', position: [210, 0.4, ROADS.alcalde.z0 - 0.6], title: 'Site length', value: '221 m', source: 'Site development plan', view: site },
    { id: 'width', position: [318, 0.4, 8.5], title: 'Site width', value: '45 m', source: 'Site development plan', view: { position: [355, 60, 50], target: [318, 0, 8.5] } },
    { id: 'mabini', position: [am, 0.3, 10], title: 'A. Mabini Street', source: 'Site development plan', view: { position: [28, 30, 40], target: [am, 0, 6] } },
    { id: 'alcalde', position: [120, 0.3, aj], title: 'Alcalde Jose', source: 'Site development plan', view: { position: [120, 52, aj + 15], target: [120, 0, aj] } },
    { id: 'conception', position: [70, 0.3, fc], title: 'F. Concepcion', source: 'Site development plan', view: { position: [78, 22, 22], target: [62, 0, fc] } },
  ],
  walk: { places },
  guide: guide as unknown as GuideData,
  minDistance: 10,
  maxDistance: 1100,
  shadowExtent: 60,
  centre: [45, 0, 5],
  Site: RioSite,
  note: 'The SketchUp model, with materials simplified for the web. Streets, neighbouring blocks and trees are drawn around it.',
};
