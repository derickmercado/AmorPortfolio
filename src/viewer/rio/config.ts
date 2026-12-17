import type { ViewerConfig } from '../types';
import { RioMassing, RioSite, VISITOR } from './RioMassing';

const { admin, lobby, exhibit } = VISITOR;
const c: [number, number, number] = [27, 2.5, -19];

export const rioViewer: ViewerConfig = {
  slug: 'rio-verde-center',
  glb: '/models/rio-verde-center.glb',
  defaultView: 'perspective',
  views: [
    { id: 'perspective', label: 'Perspective', position: [62, 24, 14], target: c },
    { id: 'front', label: 'From F. Concepcion', position: [27, 5, 22], target: [27, 3, -19] },
    { id: 'left', label: 'From A. Mabini', position: [-22, 8, -19], target: [27, 3, -19] },
    { id: 'top', label: 'Top', position: [27, 75, -18.9], target: [27, 0, -19] },
    { id: 'park', label: 'Whole site', position: [150, 130, 175], target: [105, 0, 15] },
    { id: 'steps', label: 'Massing', position: [62, 34, 24], target: [27, 2, -19] },
  ],
  sections: [],
  finishes: [
    { id: 'original', label: 'As rendered', original: true, note: 'Materials and setting approximated from her renders (pp. 5, 10, 13–15): timber cladding, black-framed glazing, terracotta canopies with timber soffits, stone roof deck, painted walkway.' },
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
  feature: { kind: 'steps', label: 'Massing steps', view: 'steps', source: 'Massing steps and text from PDF p.10, applied to the simplified model.' },
  Massing: RioMassing,
  Site: RioSite,
  massingNote: 'The 45 m × 221 m site (9945 sqm) is printed in the PDF. The visitor’s center and public bathroom are placed and sized by proportion from her site development plan and floor plans (pp. 9, 11, 17); no diameters or heights are printed.',
};
