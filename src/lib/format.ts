import type { Booking } from "../types";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export type VisibleStatus = "confirmed" | "enroute" | "completed" | "cancelled";

export function todayIso(now = new Date()) {
  return toIso(now);
}

export function toIso(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseIso(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(iso: string, days: number) {
  const date = parseIso(iso);
  date.setDate(date.getDate() + days);
  return toIso(date);
}

export function formatDate(iso: string) {
  const date = parseIso(iso);
  return `${WEEKDAYS[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function formatDateLong(iso: string) {
  const date = parseIso(iso);
  return `${WEEKDAYS_LONG[date.getDay()]} ${date.getDate()} ${MONTHS[date.getMonth()]}`;
}

export function dayChipLabel(iso: string, today: string) {
  if (iso === today) return "Today";
  if (iso === addDays(today, 1)) return "Tmrw";
  return WEEKDAYS[parseIso(iso).getDay()];
}

export function formatClock(totalMinutes: number) {
  const day = Math.floor(totalMinutes / 1440);
  const minutes = ((totalMinutes % 1440) + 1440) % 1440;
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const clock = `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return day > 0 ? `${clock}+${day}` : clock;
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours <= 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatKm(km: number) {
  return `${groupDigits(km)} km`;
}

export function money(amount: number) {
  return `R${groupDigits(Math.round(amount))}`;
}

function groupDigits(value: number) {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function minutesOfDay(now = new Date()) {
  return now.getHours() * 60 + now.getMinutes();
}

export function visibleStatus(
  booking: Pick<Booking, "status" | "date" | "departMinutes" | "arriveMinutes">,
  today = todayIso(),
  clock = minutesOfDay(),
): VisibleStatus {
  if (booking.status === "cancelled") return "cancelled";
  if (booking.date < today) return "completed";
  if (booking.date > today) return "confirmed";
  if (clock < booking.departMinutes) return "confirmed";
  if (clock >= booking.arriveMinutes) return "completed";
  return "enroute";
}

export function statusLabel(status: VisibleStatus) {
  if (status === "confirmed") return "Booked";
  if (status === "enroute") return "On the road";
  if (status === "completed") return "Arrived";
  return "Cancelled";
}

export function modeLabel(mode: "shared" | "private") {
  return mode === "shared" ? "Shared seat" : "Private car";
}
