import { hash } from "../lib/hash";
import type { Offer, RideMode, VehicleType } from "../types";
import { getCity, type Province } from "./places";

export type Driver = {
  id: string;
  name: string;
  rating: number;
  trips: number;
  phone: string;
  vehicleName: string;
  plate: string;
  type: VehicleType;
  province: Province;
};

export const vehicleMeta: Record<VehicleType, { label: string; blurb: string; capacity: number }> = {
  sedan: { label: "Sedan", blurb: "Private car, three seats", capacity: 3 },
  suv: { label: "SUV", blurb: "More boot space, four seats", capacity: 4 },
  minibus: { label: "Minibus", blurb: "Corridor van, ten seats", capacity: 10 },
  luxury: { label: "Luxury", blurb: "Quieter private cabin", capacity: 3 },
};

export const suggestedVehicleName: Record<VehicleType, string> = {
  sedan: "Toyota Corolla Cross",
  suv: "Hyundai Staria",
  minibus: "Toyota Quantum",
  luxury: "Mercedes E-Class",
};

const PRIVATE_RATE: Record<VehicleType, number> = {
  sedan: 3.2,
  suv: 4.15,
  luxury: 6.5,
  minibus: 5.05,
};

export const drivers: Driver[] = [
  { id: "thabo", name: "Thabo Mokoena", rating: 4.9, trips: 326, phone: "072 441 9088", vehicleName: "Toyota Quantum", plate: "GP 44 TK GP", type: "minibus", province: "Gauteng" },
  { id: "nomsa", name: "Nomsa Dlamini", rating: 4.9, trips: 410, phone: "083 220 1764", vehicleName: "Toyota HiAce", plate: "ND 128 334", type: "minibus", province: "KwaZulu-Natal" },
  { id: "zanele", name: "Zanele Khumalo", rating: 5.0, trips: 273, phone: "071 665 0188", vehicleName: "Mercedes Sprinter", plate: "EC 77 ZK EC", type: "minibus", province: "Eastern Cape" },
  { id: "hendrik", name: "Hendrik October", rating: 4.7, trips: 154, phone: "082 901 3345", vehicleName: "Toyota Quantum", plate: "NC 18 HO NC", type: "minibus", province: "Northern Cape" },
  { id: "boitumelo", name: "Boitumelo Segoe", rating: 4.8, trips: 201, phone: "063 441 8820", vehicleName: "Toyota Quantum", plate: "NW 12 BS NW", type: "minibus", province: "North West" },
  { id: "ayesha", name: "Ayesha Patel", rating: 4.9, trips: 188, phone: "084 118 7734", vehicleName: "Hyundai Staria", plate: "GP 19 AP GP", type: "suv", province: "Gauteng" },
  { id: "siphiwe", name: "Siphiwe Mthembu", rating: 4.8, trips: 166, phone: "072 300 2291", vehicleName: "Kia Carnival", plate: "MP 22 SM MP", type: "suv", province: "Mpumalanga" },
  { id: "yusuf", name: "Yusuf Abrahams", rating: 4.8, trips: 143, phone: "076 552 1904", vehicleName: "Toyota Fortuner", plate: "CA 778 014", type: "suv", province: "Western Cape" },
  { id: "liam", name: "Liam Fourie", rating: 4.7, trips: 142, phone: "082 667 2901", vehicleName: "VW Polo", plate: "CA 552 190", type: "sedan", province: "Western Cape" },
  { id: "karabo", name: "Karabo Ndlovu", rating: 4.8, trips: 163, phone: "071 482 1190", vehicleName: "Toyota Corolla Cross", plate: "LP 63 442", type: "sedan", province: "Limpopo" },
  { id: "lerato-m", name: "Lerato Molefe", rating: 4.9, trips: 121, phone: "083 214 0194", vehicleName: "Hyundai Creta", plate: "FS 41 LM FS", type: "sedan", province: "Free State" },
  { id: "pieter", name: "Pieter van Wyk", rating: 4.8, trips: 96, phone: "082 441 7760", vehicleName: "BMW 5 Series", plate: "CAA 44126", type: "luxury", province: "Western Cape" },
  { id: "fatima", name: "Fatima Essop", rating: 5.0, trips: 207, phone: "084 220 9081", vehicleName: "Mercedes E-Class", plate: "GP 7 FE GP", type: "luxury", province: "Gauteng" },
];

const RIDERS = [
  { name: "Naledi Motaung", phone: "071 390 2281" },
  { name: "Johan Botha", phone: "083 214 6670" },
  { name: "Amina Jacobs", phone: "060 118 4429" },
  { name: "Sipho Ncube", phone: "072 880 3314" },
  { name: "Chloe van der Merwe", phone: "082 667 1044" },
  { name: "Tshepo Molefe", phone: "063 441 2290" },
  { name: "Megan Pillay", phone: "084 300 1182" },
  { name: "Bongani Sithole", phone: "071 665 7730" },
];

const SHARED_TIMES = [5 * 60, 6 * 60 + 20, 8 * 60, 14 * 60 + 10, 18 * 60 + 30];
const PRIVATE_TIMES = [6 * 60, 8 * 60 + 30, 11 * 60, 15 * 60, 19 * 60];

export type SearchQuery = {
  fromId: string;
  toId: string;
  date: string;
  mode: RideMode;
  seats: number;
};

export function roadKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const straight = 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.max(40, Math.round(straight * 1.12));
}

export function durationMinutes(km: number) {
  const driving = (km / 95) * 60;
  const stops = Math.floor(km / 450) * 25;
  return Math.round(driving + stops);
}

export function quote(km: number, mode: RideMode, type: VehicleType) {
  const rate = mode === "shared" ? (type === "suv" ? 1.28 : 0.88) : PRIVATE_RATE[type];
  const rounded = Math.round((km * rate) / 10) * 10;
  return Math.max(mode === "shared" ? 180 : 450, rounded);
}

export function totalFare(price: number, mode: RideMode, seats: number) {
  return mode === "shared" ? price * seats : price;
}

export function typesFor(mode: RideMode, seats: number): VehicleType[] {
  if (mode === "shared") return seats <= 4 ? ["minibus", "suv"] : ["minibus"];
  if (seats <= 3) return ["sedan", "suv", "luxury"];
  if (seats === 4) return ["suv", "minibus"];
  return ["minibus"];
}

export function rideNotes(km: number) {
  let stops = "Direct, with a fuel stop only if the driver needs it.";
  if (km >= 350 && km < 800) stops = "One comfort stop. A stretch, then back on the road.";
  else if (km >= 800 && km < 1200) stops = "Two comfort stops. Plan to eat at one of them.";
  else if (km >= 1200) stops = "Two or three stops. This is a full-day crossing, not a commute.";
  return {
    stops,
    luggage: "One large bag and a small bag per person.",
    arrive: "Be at the pickup 15 minutes before departure.",
  };
}

export function sampleRiders(seedKey: string, count: number) {
  const start = hash(seedKey) % RIDERS.length;
  return Array.from({ length: count }, (_, index) => RIDERS[(start + index) % RIDERS.length]);
}

export function buildOffers(query: SearchQuery, now = new Date()): Offer[] {
  const from = getCity(query.fromId);
  const to = getCity(query.toId);
  if (!from || !to || from.province === to.province) return [];

  const km = roadKm(from, to);
  const duration = durationMinutes(km);
  const allowed = new Set(typesFor(query.mode, query.seats));
  const seed = hash(`${query.fromId}|${query.toId}|${query.date}|${query.mode}|${query.seats}`);
  const ranked = drivers
    .filter((driver) => allowed.has(driver.type) && vehicleMeta[driver.type].capacity >= query.seats)
    .sort((a, b) => {
      const aHome = a.province === from.province ? 0 : 1;
      const bHome = b.province === from.province ? 0 : 1;
      if (aHome !== bHome) return aHome - bHome;
      return hash(`${a.id}|${seed}`) - hash(`${b.id}|${seed}`);
    });

  const templates = query.mode === "shared" ? SHARED_TIMES : PRIVATE_TIMES;
  const today = toLocalIso(now);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const offers: Offer[] = [];

  ranked.slice(0, 5).forEach((driver, index) => {
    const shift = ((seed + index * 13) % 21) - 8;
    const departMinutes = clamp((templates[index % templates.length] ?? 8 * 60) + shift, 4 * 60, 21 * 60 + 30);
    if (query.date === today && departMinutes <= nowMinutes) return;

    const capacity = vehicleMeta[driver.type].capacity;
    const span = capacity - query.seats;
    const seatsLeft = query.mode === "private" ? capacity : query.seats + (span <= 0 ? 0 : (seed + index * 3) % (span + 1));

    offers.push({
      id: `${driver.id}-${query.mode}-${departMinutes}`,
      fromId: from.id,
      toId: to.id,
      date: query.date,
      mode: query.mode,
      departMinutes,
      arriveMinutes: departMinutes + duration,
      km,
      driverName: driver.name,
      driverRating: driver.rating,
      driverTrips: driver.trips,
      driverPhone: driver.phone,
      vehicleType: driver.type,
      vehicleName: driver.vehicleName,
      plate: driver.plate,
      price: quote(km, query.mode, driver.type),
      seatsLeft,
      capacity,
      pickupOptions: from.points,
      dropoffOptions: to.points,
    });
  });

  return offers.sort((a, b) => a.departMinutes - b.departMinutes);
}

export function findOffer(query: SearchQuery, offerId: string) {
  return buildOffers(query).find((offer) => offer.id === offerId);
}

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function toLocalIso(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
