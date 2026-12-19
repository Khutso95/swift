import type { MapStyleElement } from "react-native-maps";

/**
 * Google Maps style extracted from Uber's light map tint:
 * cool grey land, white local roads, slate highways, soft parks, pale water.
 * POI icons stay desaturated; cluttered labels stay quiet.
 */
export const uberMapStyle: MapStyleElement[] = [
  { featureType: "administrative", elementType: "geometry.fill", stylers: [{ color: "#d6e2e6" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#cfd4d5" }] },
  { featureType: "administrative", elementType: "labels.text.fill", stylers: [{ color: "#7492a8" }] },
  { featureType: "administrative.neighborhood", elementType: "labels.text.fill", stylers: [{ lightness: 25 }] },
  { featureType: "administrative.land_parcel", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "landscape.man_made", elementType: "geometry.fill", stylers: [{ color: "#dde2e3" }] },
  { featureType: "landscape.man_made", elementType: "geometry.stroke", stylers: [{ color: "#cfd4d5" }] },
  { featureType: "landscape.natural", elementType: "geometry.fill", stylers: [{ color: "#dde2e3" }] },
  { featureType: "landscape.natural", elementType: "labels.text.fill", stylers: [{ color: "#7492a8" }] },
  { featureType: "landscape.natural.terrain", stylers: [{ visibility: "off" }] },
  { featureType: "poi", elementType: "geometry.fill", stylers: [{ color: "#dde2e3" }] },
  { featureType: "poi", elementType: "labels.icon", stylers: [{ saturation: -100 }] },
  { featureType: "poi", elementType: "labels.text.fill", stylers: [{ color: "#588ca4" }] },
  { featureType: "poi.business", stylers: [{ visibility: "off" }] },
  { featureType: "poi.park", elementType: "geometry.fill", stylers: [{ color: "#a9de83" }] },
  { featureType: "poi.park", elementType: "geometry.stroke", stylers: [{ color: "#bae6a1" }] },
  { featureType: "poi.sports_complex", elementType: "geometry.fill", stylers: [{ color: "#c6e8b3" }] },
  { featureType: "road", elementType: "geometry.fill", stylers: [{ color: "#ffffff" }] },
  { featureType: "road", elementType: "geometry.stroke", stylers: [{ color: "#cfd4d5" }] },
  { featureType: "road", elementType: "labels.icon", stylers: [{ saturation: -45 }, { lightness: 10 }, { visibility: "on" }] },
  { featureType: "road", elementType: "labels.text.fill", stylers: [{ color: "#41626b" }] },
  { featureType: "road.arterial", elementType: "geometry.fill", stylers: [{ color: "#ffffff" }] },
  { featureType: "road.highway", elementType: "geometry.fill", stylers: [{ color: "#c1d1d6" }] },
  { featureType: "road.highway", elementType: "geometry.stroke", stylers: [{ color: "#a6b5bb" }] },
  { featureType: "road.highway", elementType: "labels.icon", stylers: [{ visibility: "on" }] },
  { featureType: "road.highway.controlled_access", elementType: "geometry.fill", stylers: [{ color: "#9fb6bd" }] },
  { featureType: "road.local", elementType: "geometry.fill", stylers: [{ color: "#ffffff" }] },
  { featureType: "transit", elementType: "labels.icon", stylers: [{ saturation: -70 }] },
  { featureType: "transit.line", elementType: "geometry.fill", stylers: [{ color: "#b4cbd4" }] },
  { featureType: "transit.line", elementType: "labels.text.fill", stylers: [{ color: "#588ca4" }] },
  { featureType: "transit.station", elementType: "labels.text.fill", stylers: [{ color: "#008cb5" }] },
  { featureType: "water", elementType: "geometry.fill", stylers: [{ color: "#a6cbe3" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#7492a8" }] },
];

/** Uber Base route stroke: black path with white casing. */
export const uberRoute = {
  valid: "#000000",
  invalid: "#D72113",
  underlay: "#FFFFFF",
  traveled: "rgba(0,0,0,0.35)",
  width: 5,
  casing: 8,
};
