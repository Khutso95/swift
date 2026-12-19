import type { LatLng } from "../components/mapGeometry";
import { cities } from "../data/places";

export type PlaceSuggestion = {
  id: string;
  label: string;
  secondary?: string;
  latitude: number;
  longitude: number;
  source: "catalog" | "search" | "location";
  kind?: "address" | "city" | "suburb" | "province" | "place";
};

type NominatimHit = {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
  class?: string;
  type?: string;
  address?: {
    road?: string;
    pedestrian?: string;
    house_number?: string;
    suburb?: string;
    neighbourhood?: string;
    city?: string;
    town?: string;
    village?: string;
    municipality?: string;
    county?: string;
    state?: string;
    state_district?: string;
    postcode?: string;
    country?: string;
  };
};

type PhotonFeature = {
  type: string;
  geometry?: { coordinates?: [number, number] };
  properties?: {
    osm_id?: number;
    osm_type?: string;
    name?: string;
    street?: string;
    housenumber?: string;
    district?: string;
    suburb?: string;
    city?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
    countrycode?: string;
    type?: string;
    extent?: number[];
  };
};

const SA_BBOX = { minLon: 16.0, minLat: -35.2, maxLon: 33.2, maxLat: -21.8 };
const RESULT_LIMIT = 28;

function kindFromType(type?: string, placeClass?: string): PlaceSuggestion["kind"] {
  const t = `${type ?? ""} ${placeClass ?? ""}`.toLowerCase();
  if (/state|province|region/.test(t)) return "province";
  if (/city|town|village|municipality|county|administrative/.test(t)) return "city";
  if (/suburb|neighbourhood|neighborhood|quarter|district/.test(t)) return "suburb";
  if (/house|building|residential|road|street|highway/.test(t)) return "address";
  return "place";
}

function formatNominatim(hit: NominatimHit): PlaceSuggestion {
  const address = hit.address ?? {};
  const street = [address.house_number, address.road || address.pedestrian].filter(Boolean).join(" ").trim();
  const locality =
    address.suburb ||
    address.neighbourhood ||
    address.city ||
    address.town ||
    address.village ||
    address.municipality ||
    address.county;
  const province = address.state || address.state_district;
  const kind = kindFromType(hit.type, hit.class);

  let label = street;
  if (!label) {
    if (kind === "province") label = province || hit.display_name.split(",")[0]?.trim() || hit.display_name;
    else label = locality || hit.display_name.split(",")[0]?.trim() || hit.display_name;
  }

  const secondaryParts = [
    street && locality && locality !== label ? locality : null,
    !street && locality && locality !== label ? locality : null,
    province && province !== label ? province : null,
    address.postcode,
    "South Africa",
  ].filter(Boolean);

  // Prefer readable secondary; fall back to full Nominatim line.
  const secondary = [...new Set(secondaryParts)].join(", ") || hit.display_name;

  return {
    id: `osm-${hit.place_id}`,
    label,
    secondary,
    latitude: Number(hit.lat),
    longitude: Number(hit.lon),
    source: "search",
    kind,
  };
}

function formatPhoton(feature: PhotonFeature, index: number): PlaceSuggestion | null {
  const props = feature.properties ?? {};
  const coords = feature.geometry?.coordinates;
  if (!coords || coords.length < 2) return null;
  if (props.countrycode && props.countrycode.toLowerCase() !== "za") return null;

  const [longitude, latitude] = coords;
  const street = [props.housenumber, props.street].filter(Boolean).join(" ").trim();
  const locality = props.suburb || props.district || props.city || props.county;
  const kind = kindFromType(props.type);
  const label =
    street ||
    props.name ||
    locality ||
    props.state ||
    "Place in South Africa";

  const secondary = [
    street && props.name && props.name !== street ? props.name : null,
    locality && locality !== label ? locality : null,
    props.state && props.state !== label ? props.state : null,
    props.postcode,
    "South Africa",
  ]
    .filter(Boolean)
    .filter((part, i, arr) => arr.indexOf(part) === i)
    .join(", ");

  return {
    id: `photon-${props.osm_type ?? "n"}-${props.osm_id ?? index}`,
    label,
    secondary: secondary || undefined,
    latitude,
    longitude,
    source: "search",
    kind,
  };
}

function dedupe(items: PlaceSuggestion[]): PlaceSuggestion[] {
  const seen = new Set<string>();
  const out: PlaceSuggestion[] = [];
  for (const item of items) {
    const key = `${item.label.toLowerCase()}|${item.latitude.toFixed(3)}|${item.longitude.toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

function inSouthAfrica(lat: number, lng: number) {
  return (
    lat >= SA_BBOX.minLat &&
    lat <= SA_BBOX.maxLat &&
    lng >= SA_BBOX.minLon &&
    lng <= SA_BBOX.maxLon
  );
}

/** Instant matches from the Swift city catalog while the network search loads. */
export function catalogSuggestions(query: string): PlaceSuggestion[] {
  const needle = query.trim().toLowerCase();
  if (needle.length < 1) return [];
  return cities
    .filter((city) => `${city.name} ${city.aka ?? ""} ${city.province}`.toLowerCase().includes(needle))
    .slice(0, 8)
    .map((city) => ({
      id: `city-${city.id}`,
      label: city.name,
      secondary: city.aka ? `${city.aka} · ${city.province}, South Africa` : `${city.province}, South Africa`,
      latitude: city.lat,
      longitude: city.lng,
      source: "catalog" as const,
      kind: "city" as const,
    }));
}

async function searchPhoton(query: string): Promise<PlaceSuggestion[]> {
  const url = new URL("https://photon.komoot.io/api/");
  url.searchParams.set("q", query);
  url.searchParams.set("lang", "en");
  url.searchParams.set("limit", String(RESULT_LIMIT));
  url.searchParams.set(
    "bbox",
    `${SA_BBOX.minLon},${SA_BBOX.minLat},${SA_BBOX.maxLon},${SA_BBOX.maxLat}`,
  );

  const res = await fetch(url.toString(), {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) throw new Error("Photon search failed");
  const body = (await res.json()) as { features?: PhotonFeature[] };
  return (body.features ?? [])
    .map((feature, index) => formatPhoton(feature, index))
    .filter((row): row is PlaceSuggestion => Boolean(row && inSouthAfrica(row.latitude, row.longitude)));
}

async function searchNominatim(query: string): Promise<PlaceSuggestion[]> {
  const q = /\bsouth africa\b/i.test(query) ? query : `${query}, South Africa`;
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "jsonv2");
  url.searchParams.set("addressdetails", "1");
  url.searchParams.set("countrycodes", "za");
  url.searchParams.set("limit", String(RESULT_LIMIT));
  url.searchParams.set("dedupe", "1");

  const res = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent": "SwiftRides/1.0 (interprovincial trips; contact@swift.local)",
    },
  });
  if (!res.ok) throw new Error("Nominatim search failed");
  const rows = (await res.json()) as NominatimHit[];
  return rows
    .map(formatNominatim)
    .filter((row) => inSouthAfrica(row.latitude, row.longitude));
}

/**
 * Live place search across real South African streets, suburbs, cities, and provinces.
 * Uses Photon autocomplete first, then Nominatim, plus the Swift city catalog.
 */
export async function searchPlaces(query: string, _near?: LatLng | null): Promise<PlaceSuggestion[]> {
  const q = query.trim();
  if (q.length < 2) return catalogSuggestions(q);

  const local = catalogSuggestions(q);
  const settled = await Promise.allSettled([searchPhoton(q), searchNominatim(q)]);
  const remote: PlaceSuggestion[] = [];
  for (const result of settled) {
    if (result.status === "fulfilled") remote.push(...result.value);
  }
  if (remote.length === 0 && settled.every((row) => row.status === "rejected")) {
    throw new Error("Place search failed");
  }

  // Prefer real network hits; keep catalog cities that still help for corridors.
  return dedupe([...remote, ...local]).slice(0, RESULT_LIMIT);
}
