import type { ViewerConfig } from '../types';
import { CoffeeMassing, CoffeeSite } from './CoffeeMassing';

const t: [number, number, number] = [4.8, 1.8, 3.8];

export const coffeeViewer: ViewerConfig = {
  slug: 'modular-coffee-shop',
  views: [
    { id: 'perspective', label: 'Perspective', position: [17, 7, 17], target: t },
    { id: 'front', label: 'Front', position: [4.8, 2.4, 21], target: t },
    { id: 'right', label: 'Right', position: [22, 3, 3.8], target: t },
    { id: 'rear', label: 'Rear', position: [4.8, 4, -13], target: t },
    { id: 'top', label: 'Top', position: [4.8, 24, 3.81], target: [4.8, 0, 3.8] },
  ],
  minDistance: 4,
  maxDistance: 45,
  shadowExtent: 22,
  centre: [5, 0, 4],
  modules: {
    position: [20, 10.5, 19.5], target: [5.5, 3.4, 4.5],
    note: 'The portfolio does not define the modules. This split follows the parts drawn in the axonometric and is an interpretation.',
  },
  Massing: CoffeeMassing,
  Site: CoffeeSite,
  note: 'Simplified model. Proportions are read from the plan and axonometric, which give no dimensions or scale.',
};
