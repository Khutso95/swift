import * as Location from "expo-location";
import type { LatLng } from "../components/mapGeometry";

/** Turn a typed street address into a map pin (South Africa bias when possible). */
export async function geocodeAddress(address: string, near?: LatLng | null): Promise<LatLng | null> {
  const query = address.trim();
  if (query.length < 3) return null;
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;

  const results = await Location.geocodeAsync(
    near ? `${query}, South Africa` : `${query}, South Africa`,
  );
  const hit = results[0];
  if (!hit) return null;
  return { latitude: hit.latitude, longitude: hit.longitude };
}

/** Turn a pin into a readable street address for the driver. */
export async function reverseGeocode(coord: LatLng): Promise<string | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;
  const results = await Location.reverseGeocodeAsync({
    latitude: coord.latitude,
    longitude: coord.longitude,
  });
  const place = results[0];
  if (!place) return null;
  const parts = [
    [place.streetNumber, place.street].filter(Boolean).join(" ").trim(),
    place.district || place.subregion || place.city,
    place.postalCode,
    place.region,
  ].filter((part): part is string => Boolean(part && String(part).trim()));
  return parts.length ? parts.join(", ") : place.name || place.city || null;
}
