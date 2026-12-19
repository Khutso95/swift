export type RideMode = "shared" | "private";
export type VehicleType = "sedan" | "suv" | "minibus" | "luxury";
export type Role = "passenger" | "driver";

export type Offer = {
  id: string;
  fromId: string;
  toId: string;
  date: string;
  mode: RideMode;
  departMinutes: number;
  arriveMinutes: number;
  km: number;
  driverName: string;
  driverRating: number;
  driverTrips: number;
  driverPhone: string;
  vehicleType: VehicleType;
  vehicleName: string;
  plate: string;
  price: number;
  seatsLeft: number;
  capacity: number;
  pickupOptions: string[];
  dropoffOptions: string[];
};

export type Booking = {
  id: string;
  /** Linked departure on the Swift system — used for live GPS. */
  departureId: string;
  fromId: string;
  toId: string;
  date: string;
  departMinutes: number;
  arriveMinutes: number;
  km: number;
  mode: RideMode;
  vehicleType: VehicleType;
  vehicleName: string;
  plate: string;
  driverName: string;
  driverRating: number;
  driverTrips: number;
  driverPhone: string;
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
  createdAt: number;
};

export type DriverPost = {
  id: string;
  fromId: string;
  toId: string;
  date: string;
  departMinutes: number;
  arriveMinutes: number;
  km: number;
  mode: RideMode;
  vehicleType: VehicleType;
  vehicleName: string;
  seatsTotal: number;
  price: number;
  pickup: string;
  dropoff: string;
  note: string;
  status: "scheduled" | "cancelled";
  createdAt: number;
};

export type SeatRequest = {
  id: string;
  postId: string;
  passengerName: string;
  phone: string;
  seats: number;
  status: "pending" | "accepted" | "declined";
};

export type Profile = {
  name: string;
  phone: string;
  homeCityId: string;
  /** Preferred checkout tender shown on Confirm. */
  preferredPayment: string;
  /** Persistent local URI for the passenger profile picture. */
  photoUri: string | null;
};

export type PersistedState = {
  role: Role | null;
  profile: Profile;
  bookings: Booking[];
  posts: DriverPost[];
  requests: SeatRequest[];
};
