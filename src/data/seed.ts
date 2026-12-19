import { addDays, todayIso } from "../lib/format";
import type { DriverPost, PersistedState, SeatRequest } from "../types";
import { durationMinutes, quote, roadKm } from "./offers";
import { requireCity } from "./places";

function span(fromId: string, toId: string) {
  const km = roadKm(requireCity(fromId), requireCity(toId));
  return { km, minutes: durationMinutes(km) };
}

export function createSeed(): PersistedState {
  const today = todayIso();
  const toPolokwane = span("pta", "plk");
  const polokwaneDepart = 6 * 60;

  const post: DriverPost = {
    id: "POST-SEED-POLOKWANE",
    fromId: "pta",
    toId: "plk",
    date: addDays(today, 2),
    departMinutes: polokwaneDepart,
    arriveMinutes: polokwaneDepart + toPolokwane.minutes,
    km: toPolokwane.km,
    mode: "shared",
    vehicleType: "minibus",
    vehicleName: "Toyota Quantum",
    seatsTotal: 10,
    price: quote(toPolokwane.km, "shared", "minibus"),
    pickup: "Pretoria Station",
    dropoff: "Polokwane Station",
    note: "Leaves on time. One stop in Bela-Bela.",
    status: "scheduled",
    createdAt: Date.now() - 1000 * 60 * 60 * 30,
  };

  const requests: SeatRequest[] = [
    {
      id: "REQ-SEED-1",
      postId: post.id,
      passengerName: "Naledi Motaung",
      phone: "071 390 2281",
      seats: 2,
      status: "pending",
    },
    {
      id: "REQ-SEED-2",
      postId: post.id,
      passengerName: "Johan Botha",
      phone: "083 214 6670",
      seats: 1,
      status: "accepted",
    },
  ];

  return {
    role: null,
    profile: {
      name: "Lerato Nkosi",
      phone: "082 555 0148",
      homeCityId: "jhb",
      preferredPayment: "Card · 4242",
      photoUri: null,
    },
    bookings: [],
    posts: [post],
    requests,
  };
}
