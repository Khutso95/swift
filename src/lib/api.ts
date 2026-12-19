import { API_BASE_URL } from "./config";
import type { RideMode, VehicleType } from "../types";

export type ApiFailure = { code: string; message: string };

export type DepartureDto = {
  id: string;
  driverId: string;
  driverName: string;
  driverRating: number;
  driverTrips: number;
  driverPhone: string;
  fromId: string;
  fromName: string;
  fromProvince: string;
  toId: string;
  toName: string;
  toProvince: string;
  date: string;
  departMinutes: number;
  arriveMinutes: number;
  km: number;
  mode: RideMode;
  vehicleType: VehicleType;
  vehicleName: string;
  plate: string;
  price: number;
  seatsTotal: number;
  seatsLeft: number;
  pickup: string;
  dropoff: string;
  pickupOptions: string[];
  dropoffOptions: string[];
  note: string;
  stops: string;
  status: "scheduled" | "cancelled";
};

export type BookingDto = {
  id: string;
  departureId: string;
  passengerName: string;
  phone: string;
  seats: number;
  pickup: string;
  dropoff: string;
  pickupLat?: number | null;
  pickupLng?: number | null;
  dropoffLat?: number | null;
  dropoffLng?: number | null;
  total: number;
  payment: string;
  paymentStatus?: string;
  refundAmount?: number;
  serviceFee?: number;
  status: "confirmed" | "cancelled";
  tripStatus: "confirmed" | "enroute" | "completed" | "cancelled";
  date: string;
  departMinutes: number;
  arriveMinutes: number;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  km: number;
  mode: RideMode;
  vehicleType: VehicleType;
  driverName: string;
  driverRating: number;
  driverTrips: number;
  driverPhone: string;
  vehicleName: string;
  plate: string;
};

function isFailure(value: unknown): value is ApiFailure {
  return Boolean(value && typeof value === "object" && "code" in value && "message" in value);
}

async function parse<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    if (isFailure(body)) throw body;
    throw { code: "http", message: `Swift system error (${res.status}).` } satisfies ApiFailure;
  }
  return body as T;
}

export async function apiGet<T>(path: string, query?: Record<string, string | number | undefined>): Promise<T> {
  const url = new URL(`${API_BASE_URL}${path}`);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value != null && value !== "") url.searchParams.set(key, String(value));
    }
  }
  const res = await fetch(url.toString(), { headers: { Accept: "application/json" } });
  return parse<T>(res);
}

export async function apiPost<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return parse<T>(res);
}

export function searchDepartures(input: {
  fromId: string;
  toId: string;
  date: string;
  mode: RideMode;
  seats: number;
}) {
  return apiGet<DepartureDto[]>("/api/departures", input);
}

export function getDeparture(id: string) {
  return apiGet<DepartureDto>(`/api/departures/${encodeURIComponent(id)}`);
}

export function openRequest(input: {
  fromId: string;
  toId: string;
  date: string;
  mode: RideMode;
  seats: number;
  passengerName: string;
  phone: string;
  pickup?: string;
  dropoff?: string;
  payment?: string;
  pickupLat?: number | null;
  pickupLng?: number | null;
  dropoffLat?: number | null;
  dropoffLng?: number | null;
}) {
  return apiPost<BookingDto>("/api/open-requests", input);
}

export function createBooking(input: {
  departureId: string;
  passengerName: string;
  phone: string;
  seats: number;
  pickup?: string;
  dropoff?: string;
  payment?: string;
  pickupLat?: number | null;
  pickupLng?: number | null;
  dropoffLat?: number | null;
  dropoffLng?: number | null;
}) {
  return apiPost<BookingDto>("/api/bookings", input);
}

export function updateBookingPoints(
  id: string,
  input: {
    pickup?: string;
    dropoff?: string;
    pickupLat?: number | null;
    pickupLng?: number | null;
    dropoffLat?: number | null;
    dropoffLng?: number | null;
  },
) {
  return apiPost<BookingDto>(`/api/bookings/${encodeURIComponent(id)}/points`, input);
}

export function listBookings(passengerName: string) {
  return apiGet<BookingDto[]>("/api/bookings", { passengerName });
}

export function cancelBooking(id: string) {
  return apiPost<BookingDto>(`/api/bookings/${encodeURIComponent(id)}/cancel`);
}

export type LocationDto = {
  departureId: string;
  latitude: number;
  longitude: number;
  updatedAt: string;
  progress: number;
  live: boolean;
  heading?: number | null;
  speedKph?: number | null;
};

export async function getBookingLocation(bookingId: string): Promise<LocationDto | null> {
  const res = await fetch(`${API_BASE_URL}/api/bookings/${encodeURIComponent(bookingId)}/location`, {
    headers: { Accept: "application/json" },
  });
  if (res.status === 404) return null;
  return parse<LocationDto>(res);
}

export function pingSystem() {
  return apiGet<{ name: string }>("/");
}
