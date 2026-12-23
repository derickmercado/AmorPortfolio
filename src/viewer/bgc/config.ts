import type { ViewerConfig } from '../types';
import { BgcMassing, BgcSite, STATION, TRACK } from './BgcMassing';

const t: [number, number, number] = [0, 10, 0];
const eye = TRACK.y + 1.9;

export const bgcViewer: ViewerConfig = {
  slug: 'bgc-pulse-station',
  views: [
    { id: 'perspective', label: 'Perspective', position: [82, 34, 92], target: t },
    { id: 'front', label: 'Front', position: [0, 12, 118], target: t },
    { id: 'left', label: 'Left side', position: [-135, 22, 8], target: t },
    { id: 'top', label: 'Top', position: [0, 190, 0.1], target: [0, 0, 0] },
    { id: 'platform', label: 'Platform', position: [-32, eye + 0.5, -8.5], target: [18, eye, -6] },
  ],
  points: [
    { id: 'ticketing', position: [-14, STATION.concourse[1] + 0.6, STATION.halfW + 0.5], title: 'Ticketing Booth', source: 'Concourse Level Floor Plan, legend 1' },
    { id: 'turnstile', position: [4, STATION.concourse[1] + 0.6, STATION.halfW + 0.5], title: 'Turnstile', source: 'Concourse Level Floor Plan, legend 2' },
    { id: 'mall', position: [STATION.halfL - 6, 9.5, -STATION.halfW - 0.6], title: 'Mall Entrance', source: 'Concourse Level Floor Plan, legend 14', view: { position: [62, 20, -52], target: [30, 10, -10] } },
    { id: 'waiting', position: [20, eye, -8], title: 'Waiting Area', source: 'Platform level floor plan, legend 4', view: { position: [0, eye + 0.6, -7.6], target: [20, eye, -8] } },
    { id: 'boarding', position: [-20, eye, 8], title: 'Special Boarding Area', source: 'Platform level floor plan, legend 1', view: { position: [0, eye + 0.6, 7.6], target: [-20, eye, 8] } },
    { id: 'track', position: [150, TRACK.y + 0.6, 0], title: 'Train track', source: 'Site analysis' },
    { id: 'aura', position: [0, 0.3, -STATION.halfW - 14], title: 'SM Aura', source: 'Site analysis', view: { position: [40, 30, -75], target: [0, 4, -20] } },
  ],
  minDistance: 8,
  maxDistance: 320,
  shadowExtent: 70,
  centre: [0, 0, 0],
  ride: {
    seconds: 24,
    path: [
      [-380, 36, -40], [-260, eye + 2, -2], [-120, eye, -2], [-STATION.halfL, eye, -2],
      [0, eye, -2], [STATION.halfL, eye, -2], [140, eye, -2], [280, eye + 4, -2], [360, 30, 30],
    ],
    stops: [
      { label: 'Approach on the viaduct', t: 0.2 },
      { label: 'Arriving at the platform', t: 0.44 },
      { label: 'Inside the station', t: 0.5 },
      { label: 'Leaving the station', t: 0.66 },
    ],
    note: 'The camera follows the track through the simplified station.',
  },
  Massing: BgcMassing,
  Site: BgcSite,
  note: 'Simplified model. Two levels on columns under a raised wave roof, following the plans, elevations and sections, which give no dimensions or scale.',
};
