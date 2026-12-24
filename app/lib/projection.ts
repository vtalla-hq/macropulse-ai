/** Web-Mercator window used by both the coastline path and every point drawn on the map. */
export const MAP = { west: -135, east: 180, north: 70, south: -50, width: 1000 };

const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const scale = MAP.width / (((MAP.east - MAP.west) * Math.PI) / 180);

export const MAP_HEIGHT = Math.round((mercator(MAP.north) - mercator(MAP.south)) * scale);

/** Degrees to map units. Anything outside the window sits on its edge. */
export function project(lat: number, lng: number) {
  const y = (mercator(MAP.north) - mercator(Math.max(-85, Math.min(85, lat)))) * scale;
  const x = (((lng - MAP.west) * Math.PI) / 180) * scale;
  return { x: Math.max(8, Math.min(MAP.width - 8, x)), y: Math.max(8, Math.min(MAP_HEIGHT - 8, y)) };
}
