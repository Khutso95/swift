import { pointAlongRoute, type LatLng } from "../components/mapGeometry";
import type { City } from "../data/places";
import type { Booking } from "../types";
import { formatClock, formatDuration, minutesOfDay, todayIso, visibleStatus, type VisibleStatus } from "./format";

export type BookingTrack = {
  status: VisibleStatus;
  /** 0 at pickup, 1 at drop-off. */
  progress: number;
  minutesToDepart: number;
  minutesToArrive: number;
  headline: string;
  detail: string;
  etaLabel: string;
  progressLabel: string;
};

type Trackable = Pick<
  Booking,
  "status" | "date" | "departMinutes" | "arriveMinutes" | "driverName" | "pickup" | "dropoff" | "plate"
>;

/** Live phase for a booking from calendar date + depart/arrive clock. */
export function bookingTrack(booking: Trackable, now = new Date()): BookingTrack {
  const today = todayIso(now);
  const clock = minutesOfDay(now);
  const status = visibleStatus(booking, today, clock);
  const span = Math.max(1, booking.arriveMinutes - booking.departMinutes);

  if (status === "cancelled") {
    return {
      status,
      progress: 0,
      minutesToDepart: 0,
      minutesToArrive: 0,
      headline: "Booking cancelled",
      detail: "This seat is released. Open Trips to book another corridor.",
      etaLabel: "—",
      progressLabel: "Cancelled",
    };
  }

  if (status === "completed") {
    return {
      status,
      progress: 1,
      minutesToDepart: 0,
      minutesToArrive: 0,
      headline: "Arrived",
      detail: `${booking.driverName} finished at ${booking.dropoff}.`,
      etaLabel: "Arrived",
      progressLabel: "100% of corridor",
    };
  }

  if (booking.date > today) {
    const days = Math.max(1, Math.round((Date.parse(`${booking.date}T00:00:00`) - Date.parse(`${today}T00:00:00`)) / 86_400_000));
    return {
      status,
      progress: 0,
      minutesToDepart: booking.departMinutes,
      minutesToArrive: booking.arriveMinutes,
      headline: "Booking held",
      detail: `Be at ${booking.pickup} by ${formatClock(Math.max(0, booking.departMinutes - 15))}. Leaves ${formatClock(booking.departMinutes)}.`,
      etaLabel: days === 1 ? "Tomorrow" : `In ${days} days`,
      progressLabel: "Waiting at pickup",
    };
  }

  const toDepart = booking.departMinutes - clock;
  const toArrive = booking.arriveMinutes - clock;

  if (status === "confirmed") {
    const boarding = toDepart <= 30;
    return {
      status,
      progress: 0,
      minutesToDepart: Math.max(0, toDepart),
      minutesToArrive: Math.max(0, toArrive),
      headline: boarding ? "Driver approaching pickup" : "Booking held",
      detail: boarding
        ? `${booking.driverName} · ${booking.plate} is heading to ${booking.pickup}.`
        : `Be at ${booking.pickup} by ${formatClock(Math.max(0, booking.departMinutes - 15))}.`,
      etaLabel: `Leaves in ${formatDuration(Math.max(0, toDepart))}`,
      progressLabel: boarding ? "Boarding soon" : "Waiting at pickup",
    };
  }

  const progress = Math.min(1, Math.max(0, (clock - booking.departMinutes) / span));
  const pct = Math.round(progress * 100);
  return {
    status,
    progress,
    minutesToDepart: 0,
    minutesToArrive: Math.max(0, toArrive),
    headline: "On the road",
    detail: `${booking.driverName} is crossing toward ${booking.dropoff}.`,
    etaLabel: `ETA ${formatClock(booking.arriveMinutes)} · ${formatDuration(Math.max(0, toArrive))} left`,
    progressLabel: `${pct}% of corridor`,
  };
}

type VehiclePin = LatLng & {
  id: string;
  name: string;
  rating: number;
  heading?: number | null;
  etaLabel?: string;
};

/** Map pin for the booked vehicle based on live progress. */
export function trackVehiclePin(
  from: City,
  to: City,
  progress: number,
  booking: Pick<Booking, "id" | "driverName" | "driverRating">,
  opts?: { etaLabel?: string },
): VehiclePin {
  const point = pointAlongRoute(from, to, progress);
  const heading =
    Math.atan2(to.lng - from.lng, to.lat - from.lat) * (180 / Math.PI);
  return {
    id: booking.id,
    name: booking.driverName,
    rating: booking.driverRating,
    heading: ((heading % 360) + 360) % 360,
    etaLabel: opts?.etaLabel,
    ...point,
  };
}

/** Map pin from a live GPS fix (not schedule interpolation). */
export function liveVehiclePin(
  booking: Pick<Booking, "id" | "driverName" | "driverRating">,
  fix: LatLng & { heading?: number | null },
  opts?: { etaLabel?: string },
): VehiclePin {
  return {
    id: booking.id,
    name: booking.driverName,
    rating: booking.driverRating,
    latitude: fix.latitude,
    longitude: fix.longitude,
    heading: fix.heading,
    etaLabel: opts?.etaLabel,
  };
}

/** Apply a live GPS fix onto the schedule-based track card. */
export function withLiveGps(
  track: BookingTrack,
  live: { progress: number; speedKph?: number | null } | null,
): BookingTrack & { source: "live" | "schedule" } {
  if (!live || track.status === "cancelled" || track.status === "completed") {
    return { ...track, source: "schedule" };
  }
  const progress = Math.min(1, Math.max(0, live.progress));
  const pct = Math.round(progress * 100);
  const speed =
    live.speedKph != null && live.speedKph > 1 ? ` · ${Math.round(live.speedKph)} km/h` : "";
  const status = track.status === "confirmed" && progress > 0.02 ? "enroute" : track.status;
  return {
    ...track,
    status,
    progress,
    headline: "On the road",
    detail: `Live GPS from your driver${speed}.`,
    progressLabel: `Live GPS · ${pct}% of corridor`,
    source: "live",
  };
}
