import type { LatLng } from "../components/mapGeometry";

export type RoadRoute = {
  coordinates: LatLng[];
  distanceKm: number;
  durationMinutes: number;
};

const cache = new Map<string, RoadRoute>();

function keyOf(a: LatLng, b: LatLng) {
  return `${a.latitude.toFixed(4)},${a.longitude.toFixed(4)}→${b.latitude.toFixed(4)},${b.longitude.toFixed(4)}`;
}

/** Public OSRM demo — real road geometry for SA corridors without a Google Directions key. */
const OSRM_URL = "https://router.project-osrm.org/route/v1/driving";

/**
 * Fetch a driving route that follows roads (not a straight corridor line).
 * Falls back to a straight segment if the router is unreachable.
 */
export async function fetchRoadRoute(
  from: LatLng,
  to: LatLng,
  options?: { signal?: AbortSignal; skipCache?: boolean },
): Promise<RoadRoute> {
  const key = keyOf(from, to);
  if (!options?.skipCache) {
    const hit = cache.get(key);
    if (hit) return hit;
  }

  const straight: RoadRoute = {
    coordinates: [from, to],
    distanceKm: haversineKm(from, to),
    durationMinutes: Math.max(1, Math.round((haversineKm(from, to) / 32) * 60)),
  };

  try {
    const url =
      `${OSRM_URL}/` +
      `${from.longitude},${from.latitude};${to.longitude},${to.latitude}` +
      `?overview=full&geometries=geojson&steps=false`;
    const res = await fetch(url, { signal: options?.signal });
    if (!res.ok) return straight;
    const data = (await res.json()) as {
      code?: string;
      routes?: { distance: number; duration: number; geometry?: { coordinates?: [number, number][] } }[];
    };
    const route = data.code === "Ok" ? data.routes?.[0] : undefined;
    const coords = route?.geometry?.coordinates;
    if (!route || !coords || coords.length < 2) return straight;

    const result: RoadRoute = {
      coordinates: coords.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
      distanceKm: route.distance / 1000,
      durationMinutes: Math.max(1, Math.round(route.duration / 60)),
    };
    cache.set(key, result);
    if (cache.size > 80) {
      const first = cache.keys().next().value;
      if (first) cache.delete(first);
    }
    return result;
  } catch {
    return straight;
  }
}

function haversineKm(a: LatLng, b: LatLng) {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Place a pin along a road polyline (0 = start, 1 = end). */
export function pointAlongPath(path: readonly LatLng[], progress: number): LatLng {
  if (path.length === 0) return { latitude: 0, longitude: 0 };
  if (path.length === 1) return path[0];
  const t = Math.min(1, Math.max(0, progress));
  const idx = t * (path.length - 1);
  const i = Math.floor(idx);
  const f = idx - i;
  const a = path[i];
  const b = path[Math.min(path.length - 1, i + 1)];
  return {
    latitude: a.latitude + (b.latitude - a.latitude) * f,
    longitude: a.longitude + (b.longitude - a.longitude) * f,
  };
}
