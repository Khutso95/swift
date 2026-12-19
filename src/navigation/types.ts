import type { RideMode } from "../types";

export type SearchQuery = {
  fromId: string;
  toId: string;
  date: string;
  mode: RideMode;
  seats: number;
  /** Typed street addresses from Search. */
  pickupAddress?: string;
  dropoffAddress?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropoffLat?: number;
  dropoffLng?: number;
};

export type RootStackParamList = {
  Welcome: undefined;
  Login: undefined;
  SignUp: undefined;
  Verify: undefined;
  Main: undefined;
  Results: SearchQuery;
  TripDetail: SearchQuery & { offerId: string };
  Checkout: SearchQuery & {
    offerId: string;
    pickup: string;
    dropoff: string;
  };
  TripStatus: { bookingId: string };
};
