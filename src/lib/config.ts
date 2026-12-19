/** Swift.System API base URL. Override with EXPO_PUBLIC_API_URL for other networks. */
export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_URL ?? "http://10.140.186.146:5080").replace(/\/$/, "");

/**
 * Browser Google Maps key — same Uber-styled Google map as on mobile.
 * Create a Maps JavaScript API key and set EXPO_PUBLIC_GOOGLE_MAPS_API_KEY.
 * When empty, the web map uses a MapLibre stand-in tinted to the Uber palette.
 */
export const GOOGLE_MAPS_API_KEY = (process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "").trim();
