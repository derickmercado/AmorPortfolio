import type { ViewerConfig } from '../types';
import { CoffeeMassing, CoffeeSite } from './CoffeeMassing';

const t: [number, number, number] = [4.8, 1.8, 3.8];

export const coffeeViewer: ViewerConfig = {
  slug: 'modular-coffee-shop',
  glb: '/models/modular-coffee-shop.glb',
  defaultView: 'perspective',
  views: [
    { id: 'perspective', label: 'Perspective', position: [17, 7, 17], target: t },
    { id: 'front', label: 'Front', position: [4.8, 2.4, 21], target: t },
    { id: 'right', label: 'Right', position: [22, 3, 3.8], target: t },
    { id: 'rear', label: 'Rear', position: [4.8, 4, -13], target: t },
    { id: 'top', label: 'Top', position: [4.8, 24, 3.81], target: [4.8, 0, 3.8] },
    { id: 'exploded', label: 'Modules', position: [20, 10.5, 19.5], target: [5.5, 3.4, 4.5] },
  ],
  sections: [],
  finishes: [{ id: 'clay', label: 'White clay', original: true }],
  infoPoints: [],
  minDistance: 4,
  maxDistance: 45,
  shadowExtent: 22,
  centre: [5, 0, 4],
  feature: {
    kind: 'modules',
    label: 'Modules',
    view: 'exploded',
    note: 'The PDF does not define the modules. This split follows the parts visible in her axonometric (p.29) and is an interpretation.',
  },
  Massing: CoffeeMassing,
  Site: CoffeeSite,
  massingNote: 'Proportions read from her plan and axonometric (p.29); the PDF prints no dimensions or scale.',
};
