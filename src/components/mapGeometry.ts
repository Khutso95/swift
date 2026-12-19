import type { City } from "../data/places";

export type MapDriverPin = {
  id: string;
  name: string;
  rating: number;
  latitude: number;
  longitude: number;
  /** Degrees clockwise from north when known. */
  heading?: number | null;
  /** Short chip above the car, e.g. "4 min". */
  etaLabel?: string;
};

export type LatLng = { latitude: number; longitude: number };

export type RouteMapProps = {
  from: City;
  to?: City;
  /** Precise pickup pin (passenger fetch point). Falls back to city center. */
  fromCoordinate?: LatLng | null;
  /** Precise drop-off pin. Falls back to city center. */
  toCoordinate?: LatLng | null;
  /** Pin caption — use the chosen street/suburb, not the corridor hub city name. */
  fromLabel?: string | null;
  toLabel?: string | null;
  height?: number;
  framed?: boolean;
  /** Edge-to-edge Uber-style hero — no card chrome. */
  bleed?: boolean;
  cities?: readonly City[];
  onSelectCity?: (id: string) => void;
  caption?: string;
  captionInset?: number;
  movable?: boolean;
  /** Allow dragging / tapping to change pickup and drop-off. */
  editable?: boolean;
  editing?: "from" | "to" | null;
  onPickCoordinate?: (point: { latitude: number; longitude: number }) => void;
  onDragEnd?: (role: "from" | "to", point: { latitude: number; longitude: number }) => void;
  showUserLocation?: boolean;
  /** 0–1 of corridor already traveled (fades the rear of the route like Uber). */
  routeProgress?: number;
  showEndpointLabels?: boolean;
  drivers?: readonly MapDriverPin[];
  onSelectDriver?: (id: string) => void;
  /**
   * Optional road polyline (OSRM / Directions). When omitted the map fetches a
   * real driving route between the endpoints; straight-line is only a fallback.
   */
  path?: readonly LatLng[] | null;
};

export function routeCoordinates(from: City, to: City, steps = 28): LatLng[] {
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    return {
      latitude: from.lat + (to.lat - from.lat) * t,
      longitude: from.lng + (to.lng - from.lng) * t,
    };
  });
}

/** Interpolate a point along the straight corridor (0 = origin, 1 = destination). */
export function pointAlongRoute(from: City, to: City, progress: number): LatLng {
  const t = Math.min(1, Math.max(0, progress));
  return {
    latitude: from.lat + (to.lat - from.lat) * t,
    longitude: from.lng + (to.lng - from.lng) * t,
  };
}

/** Place a driver pin along the corridor so ratings show on the live map. */
export function driverPinAlongRoute(from: City, to: City, seed: string): LatLng {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 31 + seed.charCodeAt(index)) >>> 0;
  const t = 0.18 + ((hash % 65) / 100) * 0.64;
  const jitter = ((hash % 17) - 8) * 0.02;
  const base = pointAlongRoute(from, to, t);
  return {
    latitude: base.latitude + jitter * 0.15,
    longitude: base.longitude + jitter * 0.12,
  };
}

const bounds = { minLat: -35.1, maxLat: -21.85, minLng: 16.05, maxLng: 33.25 };
const pad = 0.07;

export function project(lat: number, lng: number, width: number, height: number) {
  const spanLat = bounds.maxLat - bounds.minLat;
  const spanLng = bounds.maxLng - bounds.minLng;
  return {
    x: pad * width + ((lng - bounds.minLng) / spanLng) * (1 - pad * 2) * width,
    y: pad * height + ((bounds.maxLat - lat) / spanLat) * (1 - pad * 2) * height,
  };
}

export function ringPath(ring: ReadonlyArray<readonly [number, number]>, width: number, height: number) {
  const commands = ring.map(([lat, lng], index) => {
    const point = project(lat, lng, width, height);
    return `${index === 0 ? "M" : "L"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
  });
  return `${commands.join(" ")} Z`;
}
