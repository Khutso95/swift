import type { Booking, Offer } from "../types";
import type { BookingDto, DepartureDto } from "./api";

export function departureToOffer(departure: DepartureDto): Offer {
  return {
    id: departure.id,
    fromId: departure.fromId,
    toId: departure.toId,
    date: departure.date,
    mode: departure.mode,
    departMinutes: departure.departMinutes,
    arriveMinutes: departure.arriveMinutes,
    km: departure.km,
    driverName: departure.driverName,
    driverRating: departure.driverRating,
    driverTrips: departure.driverTrips,
    driverPhone: departure.driverPhone,
    vehicleType: departure.vehicleType,
    vehicleName: departure.vehicleName,
    plate: departure.plate,
    price: Number(departure.price),
    seatsLeft: departure.seatsLeft,
    capacity: departure.seatsTotal,
    pickupOptions: departure.pickupOptions?.length ? departure.pickupOptions : [departure.pickup],
    dropoffOptions: departure.dropoffOptions?.length ? departure.dropoffOptions : [departure.dropoff],
  };
}

export function bookingFromDto(dto: BookingDto): Booking {
  return {
    id: dto.id,
    departureId: dto.departureId,
    fromId: dto.fromId,
    toId: dto.toId,
    date: dto.date,
    departMinutes: dto.departMinutes,
    arriveMinutes: dto.arriveMinutes,
    km: dto.km,
    mode: dto.mode,
    vehicleType: dto.vehicleType,
    vehicleName: dto.vehicleName,
    plate: dto.plate,
    driverName: dto.driverName,
    driverRating: dto.driverRating,
    driverTrips: dto.driverTrips,
    driverPhone: dto.driverPhone,
    seats: dto.seats,
    pickup: dto.pickup,
    dropoff: dto.dropoff,
    pickupLat: dto.pickupLat ?? null,
    pickupLng: dto.pickupLng ?? null,
    dropoffLat: dto.dropoffLat ?? null,
    dropoffLng: dto.dropoffLng ?? null,
    total: Number(dto.total),
    payment: dto.payment,
    paymentStatus: dto.paymentStatus,
    refundAmount: dto.refundAmount == null ? undefined : Number(dto.refundAmount),
    serviceFee: dto.serviceFee == null ? undefined : Number(dto.serviceFee),
    status: dto.status === "cancelled" ? "cancelled" : "confirmed",
    createdAt: Date.now(),
  };
}
