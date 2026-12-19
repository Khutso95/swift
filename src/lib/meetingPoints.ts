import type { City } from "../data/places";
import { haversineKm } from "../data/places";
import type { LatLng } from "../components/mapGeometry";

/** Human label for a passenger fetch / drop pin the driver can act on. */
export function meetingLabel(city: City, coord: LatLng | null | undefined, role: "pickup" | "dropoff") {
  if (!coord) return city.points[0] ?? city.name;
  const km = haversineKm({ lat: city.lat, lng: city.lng }, { lat: coord.latitude, lng: coord.longitude });
  if (km < 0.35) return city.points[0] ?? city.name;
  return role === "pickup" ? `Fetch me here · ${city.name}` : `Drop me here · ${city.name}`;
}

export function isCustomMeeting(label: string, city: City) {
  return !city.points.includes(label);
}
