import type { ViewerConfig } from '../types';
import { HouseMassing } from './HouseMassing';
import { HouseSite } from './HouseSite';
import { LEVEL, siteCentre } from './houseData';

const [cx, cy, cz] = siteCentre;

export const houseViewer: ViewerConfig = {
  slug: 'two-storey-residence',
  views: [
    { id: 'perspective', label: 'Perspective', position: [cx + 17, 8, cz + 21], target: [cx + 0.4, 3.2, cz + 1.2] },
    { id: 'front', label: 'Front', position: [cx, cy, cz + 29], target: [cx, cy, cz] },
    { id: 'rear', label: 'Rear', position: [cx, cy, cz - 28], target: [cx, cy, cz] },
    { id: 'left', label: 'Left', position: [cx - 28, cy, cz + 1], target: [cx, cy, cz + 1] },
    { id: 'right', label: 'Right', position: [cx + 29, cy, cz + 1], target: [cx, cy, cz + 1] },
    { id: 'top', label: 'Top', position: [cx, 34, cz + 0.01], target: [cx, 0, cz] },
  ],
  sections: [
    { id: 'longitudinal', label: 'Longitudinal', note: 'front removed', axis: 'z', min: 2.2, max: 12.2, initial: 7.0, position: [cx + 3, 6.5, cz + 20], target: [cx, 3.4, cz] },
    { id: 'cross', label: 'Cross', note: 'side removed', axis: 'x', min: 2.95, max: 14.6, initial: 9.9, position: [cx + 21, 6.5, cz + 3], target: [cx, 3.4, cz] },
    { id: 'plan', label: 'Plan cut', note: 'upper part removed', axis: 'y', min: 0.8, max: LEVEL.apex + 0.3, initial: 5.2, position: [cx + 6, 24, cz + 13], target: [cx, 2, cz] },
  ],
  finishes: [{ id: 'clay', label: 'Clay' }, { id: 'original', label: 'As rendered' }],
  points: [
    { id: 'living', position: [11.9, 1.9, 8.9], title: 'Living area', source: 'Living Area (High Ceiling), Ground Floor Plan', view: { position: [24, 4.4, 20.5], target: [12, 2.6, 8.6] } },
    { id: 'lanai', position: [15, 1.1, 4.1], title: 'Lanai', source: 'Ground Floor Plan', view: { position: [26.5, 4.6, 10.5], target: [14.5, 1.8, 4.2] } },
    { id: 'porch', position: [9.3, 0.75, 11.1], title: 'Porch', source: 'Ground Floor Plan', view: { position: [13.5, 3.4, 24], target: [10, 1.8, 10.8] } },
    { id: 'balcony', position: [4.6, LEVEL.secondFfl + 0.15, 11.6], title: 'Balcony', source: 'Second Floor Plan', view: { position: [9, 7.2, 23], target: [4.8, 4.4, 11] } },
    { id: 'apex', position: [cx, LEVEL.apex, 6.25], title: 'Roof apex', value: '± 8300', source: 'Sections and elevations', view: { position: [20, 13.5, 24], target: [8.2, 6.6, 6.2] } },
  ],
  minDistance: 5,
  maxDistance: 75,
  shadowExtent: 17,
  centre: [9, 0, 7.5],
  Massing: HouseMassing,
  Site: HouseSite,
  note: 'Simplified model built from the plans, sections and elevations. Heights of the rear and left windows are not drawn, so they are estimated.',
};
