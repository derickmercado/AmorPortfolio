import type { ViewerConfig } from '../types';
import { HouseMassing } from './HouseMassing';
import { HouseSite } from './HouseSite';
import { LEVEL, siteCentre } from './houseData';

const [cx, , cz] = siteCentre;
const t = siteCentre;

export const houseViewer: ViewerConfig = {
  slug: 'two-storey-residence',
  glb: '/models/two-storey-residence.glb',
  defaultView: 'perspective',
  views: [
    { id: 'perspective', label: 'Perspective', position: [cx + 19, 11, cz + 22], target: t },
    { id: 'front', label: 'Front', position: [cx, 4.2, cz + 27], target: [cx, 3.6, cz] },
    { id: 'rear', label: 'Rear', position: [cx, 5.5, cz - 26], target: [cx, 3.6, cz] },
    { id: 'left', label: 'Left', position: [cx - 26, 5, cz], target: [cx, 3.6, cz] },
    { id: 'right', label: 'Right', position: [cx + 27, 5, cz], target: [cx, 3.6, cz] },
    { id: 'top', label: 'Top', position: [cx, 36, cz + 0.01], target: [cx, 0, cz] },
    { id: 'section-long', label: 'Section view', position: [cx + 3, 6.5, cz + 19], target: [cx, 3.4, cz] },
    { id: 'section-cross', label: 'Section view', position: [cx + 20, 6.5, cz + 3], target: [cx, 3.4, cz] },
    { id: 'section-plan', label: 'Section view', position: [cx + 8, 22, cz + 14], target: [cx, 2, cz] },
  ],
  sections: [
    { id: 'longitudinal', label: 'Longitudinal (front removed)', axis: 'z', min: 2.2, max: 10.4, initial: 7.5, view: 'section-long' },
    { id: 'cross', label: 'Cross (side removed)', axis: 'x', min: 2.6, max: 13.9, initial: 9.9, view: 'section-cross' },
    { id: 'plan', label: 'Plan (roof removed)', axis: 'y', min: 0.8, max: 8.2, initial: 5.2, view: 'section-plan' },
  ],
  finishes: [
    { id: 'clay', label: 'White clay', original: true, note: 'Neutral massing, no materials.' },
    { id: 'original', label: 'As rendered', original: true, note: 'Approximate colours from her render (p.23): cream walls, red roof, timber soffit, stone pier.' },
    { id: 'study-white', label: 'White render, charcoal roof', original: false },
    { id: 'study-timber', label: 'Timber cladding, dark roof', original: false },
    { id: 'study-concrete', label: 'Board-formed concrete', original: false },
  ],
  infoPoints: [
    { id: 'apex', position: [cx, LEVEL.apex + 0.35, cz - 0.6], title: 'Roof apex', value: '± 8300', source: 'Sections and elevations, p.25–26' },
    { id: 'beam', position: [14.8, LEVEL.beam - 0.2, 11.3], title: 'Top of the beam', value: '± 6500', source: 'Sections, p.25' },
    { id: 'second-ffl', position: [3.6, LEVEL.secondFfl + 0.15, 12.35], title: 'Second F.F.L', value: '± 3700', source: 'Sections, p.25' },
    { id: 'ffl', position: [10.6, LEVEL.ffl + 0.05, 12.6], title: 'F.F.L', value: '± 600', source: 'Sections, p.25' },
    { id: 'living', position: [11.8, 2.4, 10.7], title: 'Living Area (High Ceiling)', source: 'Proposed Ground Floor Plan, p.24' },
    { id: 'lanai', position: [15.1, 1.6, 4.2], title: 'Lanai', source: 'Proposed Ground Floor Plan, p.24' },
    { id: 'porch', position: [9.2, 0.75, 11.8], title: 'Porch', source: 'Proposed Ground Floor Plan, p.24' },
    { id: 'balcony', position: [5.6, LEVEL.secondFfl + 1.3, 11.6], title: 'Balcony', source: 'Proposed Second Floor Plan, p.24' },
    { id: 'setback', position: [3.4, 0.05, 13.8], title: 'Front setback per R1 classification', value: '4500', source: 'Proposed Ground Floor Plan, p.24' },
    { id: 'lot', position: [19.6, 0.05, 14.6], title: 'Property line', value: '20000 × 15000', source: 'Proposed Ground Floor Plan, p.24' },
    { id: 'road', position: [10, 0.05, 19.8], title: '10.0 M. road right of way', source: 'Proposed Ground Floor Plan, p.24' },
  ],
  minDistance: 7,
  maxDistance: 75,
  shadowExtent: 30,
  centre: [10, 0, 7],
  Massing: HouseMassing,
  Site: HouseSite,
  massingNote: 'Built from her plans, sections and elevations (pp. 24–26): grid 11500 × 8500, levels +600 to the roof apex at +8300. Openings and inner walls are approximate.',
};
