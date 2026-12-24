import { project } from './projection';
import type { GeoPoint } from './engine';

type LabelSide = 'left' | 'right' | 'above-left' | 'above-right' | 'below-left' | 'below-right';

export interface Place extends GeoPoint {
  /** Which price tab watches this place. */
  tab: 'oil' | 'chips' | 'freight';
  side: LabelSide;
}

/** Every chokepoint named in MACRO_TABS. */
export const PLACES: Place[] = [
  { name: 'Strait of Hormuz', lat: 26.57, lng: 56.25, tab: 'oil', side: 'above-right' },
  { name: 'Bab el-Mandeb', lat: 12.58, lng: 43.33, tab: 'oil', side: 'below-left' },
  { name: 'Taiwan Strait', lat: 24.5, lng: 119.5, tab: 'chips', side: 'below-right' },
  { name: 'Ganzhou', lat: 25.83, lng: 114.93, tab: 'chips', side: 'left' },
  { name: 'Suez', lat: 30.0, lng: 32.55, tab: 'freight', side: 'below-left' },
  { name: 'Panama', lat: 9.1, lng: -79.7, tab: 'freight', side: 'above-left' },
  { name: 'Ningbo-Zhoushan', lat: 29.87, lng: 121.55, tab: 'freight', side: 'above-right' },
];

export const isNear = (a: { lat: number; lng: number }, b: { lat: number; lng: number }, degrees: number) =>
  Math.hypot(a.lat - b.lat, a.lng - b.lng) <= degrees;

export function labelSide(p: GeoPoint): LabelSide {
  const known = PLACES.find((place) => isNear(place, p, 2));
  if (known) return known.side;
  if (isNear(p, { lat: 12, lng: 4 }, 0.5)) return 'above-left'; // where unplaced reports land
  return p.lng > 90 || (p.lng < -60 && p.lng > -90) ? 'left' : 'right';
}

/** Schematic sea lanes as [lng, lat] waypoints. Drawn for orientation, not navigation. */
const LANE_POINTS: Record<string, [number, number][]> = {
  'europe-suez-india': [
    [4, 52], [1.6, 51], [-2, 50], [-6, 48.6], [-10, 44], [-10.2, 37], [-6, 35.9], [-2, 36.2], [5, 38], [11, 37.8],
    [16, 35.4], [25, 33.7], [31.5, 32], [32.4, 31], [32.55, 29.8], [34.2, 27.2], [38, 21], [42, 14.6], [43.33, 12.58],
    [45, 11.9], [52, 13], [62, 11], [74, 6.6], [80.5, 5.3],
  ],
  'india-malacca-china': [
    [80.5, 5.3], [94, 6.2], [99, 4.2], [103, 1.3], [105, 2], [109.5, 8], [113.5, 16], [117.5, 22], [119.5, 24.5],
    [122, 27.5], [122.8, 30.2], [122.6, 31.4],
  ],
  cape: [
    [-10.2, 40], [-13, 34], [-18.5, 22], [-18.5, 12], [-10, 1], [2, -16], [14, -33], [19, -36], [27, -35.5],
    [48, -28.5], [64, -14], [82, 0], [94, 6.2],
  ],
  gulf: [[50.5, 28.4], [52.6, 26.4], [55, 25.9], [56.3, 26.6], [57, 25.2], [60.5, 23.2], [65, 17], [73, 8], [80.5, 5.3]],
  'panama-europe': [
    [1.6, 51], [-4, 49.2], [-12, 47], [-40, 34], [-62, 21], [-67.9, 18.4], [-73, 14], [-79.6, 10], [-79.7, 9.1],
    [-79.5, 7.6], [-82, 6], [-95, 11.5], [-115, 22], [-135, 31],
  ],
  'us-east': [[-73.4, 40.2], [-73.6, 30], [-73.8, 21.5], [-74.6, 18], [-79.6, 10]],
  'chile-pacific': [[-70.8, -23], [-76, -23], [-100, -19], [-135, -9]],
  'chile-panama': [[-70.8, -23], [-74, -20], [-83, -8], [-82.5, 1], [-79.5, 7.6]],
  'china-pacific': [[122.6, 31.4], [122.8, 30.2], [130.4, 30.2], [142, 33.5], [160, 41], [180, 47]],
};

/** Quadratic curve through the midpoints, so lanes bend like courses rather than corners. */
function toPath(points: [number, number][]) {
  const p = points.map(([lng, lat]) => project(lat, lng));
  const f = (n: number) => n.toFixed(1);
  let d = `M${f(p[0].x)} ${f(p[0].y)}`;
  for (let i = 1; i < p.length - 1; i++) {
    d += `Q${f(p[i].x)} ${f(p[i].y)} ${f((p[i].x + p[i + 1].x) / 2)} ${f((p[i].y + p[i + 1].y) / 2)}`;
  }
  const last = p[p.length - 1];
  return `${d}L${f(last.x)} ${f(last.y)}`;
}

export const LANES = Object.entries(LANE_POINTS).map(([id, points]) => ({ id, points, d: toPath(points) }));

export const lanesThrough = (p: GeoPoint) =>
  LANES.filter((lane) => lane.points.some(([lng, lat]) => isNear({ lat, lng }, p, 3)));
