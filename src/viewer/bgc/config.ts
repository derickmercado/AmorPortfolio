import type { ViewerConfig } from '../types';
import { BgcMassing, BgcSite, STATION, TRACK } from './BgcMassing';

const t: [number, number, number] = [0, 10, 0];
const eye = TRACK.y + 1.9;

export const bgcViewer: ViewerConfig = {
  slug: 'bgc-pulse-station',
  glb: '/models/bgc-pulse-station.glb',
  defaultView: 'perspective',
  views: [
    { id: 'perspective', label: 'Perspective', position: [82, 34, 92], target: t },
    { id: 'front', label: 'Front', position: [0, 12, 118], target: t },
    { id: 'left', label: 'Left side', position: [-135, 22, 8], target: t },
    { id: 'top', label: 'Top', position: [0, 190, 0.1], target: [0, 0, 0] },
    { id: 'platform', label: 'Platform', position: [-32, eye + 0.5, -8.5], target: [18, eye, -6] },
  ],
  sections: [],
  finishes: [{ id: 'clay', label: 'White clay', original: true }],
  infoPoints: [
    { id: 'ticketing', position: [-14, STATION.concourse[1] + 0.6, STATION.halfW + 0.5], title: 'Ticketing Booth', source: 'Concourse Level Floor Plan, legend 1, p.33' },
    { id: 'turnstile', position: [4, STATION.concourse[1] + 0.6, STATION.halfW + 0.5], title: 'Turnstile', source: 'Concourse Level Floor Plan, legend 2, p.33' },
    { id: 'mall', position: [STATION.halfL - 6, 9.5, -STATION.halfW - 0.6], title: 'Mall Entrance', source: 'Concourse Level Floor Plan, legend 14, p.33' },
    { id: 'waiting', position: [20, eye, -8], title: 'Waiting Area', source: 'Platform level floor plan, legend 4, p.33' },
    { id: 'boarding', position: [-20, eye, 8], title: 'Special Boarding Area', source: 'Platform level floor plan, legend 1, p.33' },
    { id: 'track', position: [150, TRACK.y + 0.6, 0], title: 'Train track', source: 'Site analysis, p.32' },
    { id: 'aura', position: [0, 2, -STATION.halfW - 14], title: 'SM Aura (connected to the Market Market terminal)', source: 'Site analysis, p.32' },
  ],
  minDistance: 8,
  maxDistance: 320,
  shadowExtent: 70,
  centre: [0, 0, 0],
  feature: {
    kind: 'ride',
    label: 'Track ride',
    duration: 24,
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
    note: 'The camera follows the track through the simplified station. The PDF gives no track length, so no distances are shown.',
  },
  Massing: BgcMassing,
  Site: BgcSite,
  massingNote: 'Two levels on columns with a raised wave roof, following her plans, elevations and sections (pp. 33–34). The PDF prints no dimensions or scale, so proportions are estimated.',
};
