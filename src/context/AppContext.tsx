import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { createSeed } from "../data/seed";
import { sampleRiders } from "../data/offers";
import { getCity } from "../data/places";
import {
  clearSession,
  loadSession,
  signInAccount,
  signUpAccount,
  type AuthSession,
  type StoredAccount,
} from "../lib/auth";
import {
  cancelBooking as cancelBookingApi,
  createBooking,
  openRequest,
  listBookings,
  updateBookingPoints as updateBookingPointsApi,
  type ApiFailure,
} from "../lib/api";
import { bookingFromDto } from "../lib/apiAdapters";
import { makeId } from "../lib/id";
import { persistProfilePhoto } from "../lib/profilePhoto";
import { heldSeats } from "../lib/seats";
import { clearIdentity, loadIdentity, saveIdentity, type IdentityProof } from "../lib/verification";
import type { Booking, DriverPost, PersistedState, Profile, Role, SeatRequest } from "../types";

const STORAGE_KEY = "swift.interprovincial.v3";

type AppContextValue = {
  ready: boolean;
  role: Role | null;
  session: AuthSession | null;
  verified: boolean;
  identity: IdentityProof | null;
  profile: Profile;
  bookings: Booking[];
  posts: DriverPost[];
  requests: SeatRequest[];
  systemOnline: boolean;
  setRole: (role: Role | null) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  signUp: (input: {
    name: string;
    phone: string;
    email: string;
    password: string;
  }) => Promise<{ ok: true; needsVerification: boolean } | { ok: false; message: string }>;
  signIn: (input: {
    email: string;
    password: string;
  }) => Promise<{ ok: true; needsVerification: boolean } | { ok: false; message: string }>;
  signOut: () => Promise<void>;
  completeVerification: (
    proof: Omit<IdentityProof, "email" | "verified"> & { fullName: string; faceUri?: string | null },
  ) => Promise<void>;
  setProfilePhoto: (photoUri: string | null) => void;
  revokeVerification: () => Promise<void>;
  refreshBookings: () => Promise<void>;
  bookTrip: (input: {
    departureId: string;
    seats: number;
    pickup: string;
    dropoff: string;
    payment: string;
    pickupLat?: number | null;
    pickupLng?: number | null;
    dropoffLat?: number | null;
    dropoffLng?: number | null;
  }) => Promise<{ ok: true; booking: Booking } | { ok: false; message: string }>;
  requestOpenRide: (input: {
    fromId: string;
    toId: string;
    date: string;
    mode: Booking["mode"];
    seats: number;
    pickup: string;
    dropoff: string;
    payment: string;
    pickupLat?: number | null;
    pickupLng?: number | null;
    dropoffLat?: number | null;
    dropoffLng?: number | null;
  }) => Promise<{ ok: true; booking: Booking } | { ok: false; message: string }>;
  updateBookingPoints: (input: {
    bookingId: string;
    pickup?: string;
    dropoff?: string;
    pickupLat?: number | null;
    pickupLng?: number | null;
    dropoffLat?: number | null;
    dropoffLng?: number | null;
  }) => Promise<{ ok: true; booking: Booking } | { ok: false; message: string }>;
  cancelBooking: (id: string) => Promise<{ ok: true } | { ok: false; message: string }>;
  addPost: (input: Omit<DriverPost, "id" | "status" | "createdAt">) => void;
  acceptRequest: (id: string) => void;
  declineRequest: (id: string) => void;
  cancelPost: (id: string) => void;
  resetDemo: () => void;
};

const AppContext = createContext<AppContextValue | null>(null);

function sanitize(value: unknown): PersistedState | null {
  if (!value || typeof value !== "object") return null;
  const parsed = value as PersistedState;
  if (!parsed.profile || typeof parsed.profile.name !== "string") return null;
  if (!Array.isArray(parsed.bookings) || !Array.isArray(parsed.posts) || !Array.isArray(parsed.requests)) return null;
  if (parsed.role === "driver") parsed.role = "passenger";
  if (parsed.role !== "passenger") parsed.role = null;
  if (!getCity(parsed.profile.homeCityId)) parsed.profile.homeCityId = "jhb";
  if (typeof parsed.profile.preferredPayment !== "string" || !parsed.profile.preferredPayment.trim()) {
    parsed.profile.preferredPayment = "Card · 4242";
  }
  if (typeof parsed.profile.photoUri !== "string") {
    parsed.profile.photoUri = null;
  }
  parsed.bookings = parsed.bookings.map((booking) => ({
    ...booking,
    departureId: typeof booking.departureId === "string" ? booking.departureId : "",
  }));
  return parsed;
}

function applyAccount(account: StoredAccount, proof: IdentityProof | null): Partial<PersistedState> {
  return {
    role: proof?.verified ? "passenger" : null,
    profile: {
      name: proof?.fullName || account.name,
      phone: account.phone,
      homeCityId: "jhb",
      preferredPayment: "Card · 4242",
      photoUri: null,
    },
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PersistedState>(createSeed);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [identity, setIdentity] = useState<IdentityProof | null>(null);
  const [ready, setReady] = useState(false);
  const [systemOnline, setSystemOnline] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [raw, active] = await Promise.all([AsyncStorage.getItem(STORAGE_KEY), loadSession()]);
        if (!alive) return;
        if (raw) {
          try {
            const next = sanitize(JSON.parse(raw));
            if (next) setState(next);
          } catch {
            // Keep the fresh demo if storage is unreadable.
          }
        }
        if (active) {
          const proof = await loadIdentity(active.email);
          if (!alive) return;
          setSession(active);
          setIdentity(proof);
          setState((prev) => ({
            ...prev,
            role: proof?.verified ? "passenger" : null,
            profile: {
              ...prev.profile,
              name: proof?.fullName || prev.profile.name,
            },
          }));
        } else {
          setSession(null);
          setIdentity(null);
          setState((prev) => ({ ...prev, role: null }));
        }
      } catch {
        // Boot with demo state.
      } finally {
        if (alive) setReady(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(state)).catch(() => undefined);
  }, [ready, state]);

  async function refreshBookingsFor(name: string) {
    if (!name.trim()) {
      setState((prev) => ({ ...prev, bookings: [] }));
      return;
    }
    try {
      const rows = await listBookings(name.trim());
      setSystemOnline(true);
      setState((prev) => ({ ...prev, bookings: rows.map(bookingFromDto) }));
    } catch {
      setSystemOnline(false);
    }
  }

  useEffect(() => {
    if (!ready || !identity?.verified) return;
    void refreshBookingsFor(state.profile.name);
  }, [ready, identity?.verified, state.profile.name]);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      role: state.role,
      session,
      verified: Boolean(identity?.verified),
      identity,
      profile: state.profile,
      bookings: state.bookings,
      posts: state.posts,
      requests: state.requests,
      systemOnline,
      setRole: (role) => setState((prev) => ({ ...prev, role })),
      updateProfile: (patch) => setState((prev) => ({ ...prev, profile: { ...prev.profile, ...patch } })),
      signUp: async (input) => {
        const result = await signUpAccount(input);
        if (!result.ok) return result;
        const proof = await loadIdentity(result.account.email);
        setSession(result.session);
        setIdentity(proof);
        setState((prev) => ({ ...prev, ...applyAccount(result.account, proof), profile: { ...prev.profile, ...applyAccount(result.account, proof).profile! } }));
        return { ok: true, needsVerification: !proof?.verified };
      },
      signIn: async (input) => {
        const result = await signInAccount(input);
        if (!result.ok) return result;
        const proof = await loadIdentity(result.account.email);
        setSession(result.session);
        setIdentity(proof);
        setState((prev) => ({
          ...prev,
          role: proof?.verified ? "passenger" : null,
          profile: {
            ...prev.profile,
            name: proof?.fullName || result.account.name,
            phone: result.account.phone || prev.profile.phone,
          },
        }));
        return { ok: true, needsVerification: !proof?.verified };
      },
      signOut: async () => {
        await clearSession();
        setSession(null);
        setIdentity(null);
        setState((prev) => ({ ...prev, role: null }));
      },
      completeVerification: async (proofInput) => {
        if (!session) throw new Error("Sign in before verifying identity.");
        const proof: IdentityProof = {
          verified: true,
          email: session.email,
          fullName: proofInput.fullName,
          idNumber: proofInput.idNumber,
          idCapturedAt: proofInput.idCapturedAt,
          faceCapturedAt: proofInput.faceCapturedAt,
          verifiedAt: proofInput.verifiedAt,
        };
        let photoUri: string | null = null;
        if (proofInput.faceUri) {
          try {
            photoUri = await persistProfilePhoto(proofInput.faceUri);
          } catch {
            photoUri = proofInput.faceUri;
          }
        }
        await saveIdentity(proof);
        setIdentity(proof);
        setState((prev) => ({
          ...prev,
          role: "passenger",
          profile: {
            ...prev.profile,
            name: proof.fullName.trim() || prev.profile.name,
            photoUri: photoUri ?? prev.profile.photoUri,
          },
        }));
      },
      setProfilePhoto: (photoUri) =>
        setState((prev) => ({
          ...prev,
          profile: { ...prev.profile, photoUri },
        })),
      revokeVerification: async () => {
        if (session) await clearIdentity(session.email);
        setIdentity(null);
        setState((prev) => ({ ...prev, role: null }));
      },
      refreshBookings: async () => {
        await refreshBookingsFor(state.profile.name);
      },
      requestOpenRide: async (input) => {
        try {
          const dto = await openRequest({
            fromId: input.fromId,
            toId: input.toId,
            date: input.date,
            mode: input.mode,
            seats: input.seats,
            passengerName: state.profile.name,
            phone: state.profile.phone,
            pickup: input.pickup,
            dropoff: input.dropoff,
            payment: input.payment,
            pickupLat: input.pickupLat,
            pickupLng: input.pickupLng,
            dropoffLat: input.dropoffLat,
            dropoffLng: input.dropoffLng,
          });
          const booking = bookingFromDto(dto);
          setSystemOnline(true);
          setState((prev) => ({ ...prev, bookings: [booking, ...prev.bookings.filter((item) => item.id !== booking.id)] }));
          return { ok: true, booking };
        } catch (error) {
          const failure = error as ApiFailure;
          return { ok: false, message: failure?.message ?? "Could not reach the Swift system." };
        }
      },
      bookTrip: async (input) => {
        try {
          const dto = await createBooking({
            departureId: input.departureId,
            passengerName: state.profile.name,
            phone: state.profile.phone,
            seats: input.seats,
            pickup: input.pickup,
            dropoff: input.dropoff,
            payment: input.payment,
            pickupLat: input.pickupLat,
            pickupLng: input.pickupLng,
            dropoffLat: input.dropoffLat,
            dropoffLng: input.dropoffLng,
          });
          const booking = bookingFromDto(dto);
          setSystemOnline(true);
          setState((prev) => ({ ...prev, bookings: [booking, ...prev.bookings.filter((item) => item.id !== booking.id)] }));
          return { ok: true, booking };
        } catch (error) {
          const failure = error as ApiFailure;
          return { ok: false, message: failure?.message ?? "Could not reach the Swift system." };
        }
      },
      updateBookingPoints: async (input) => {
        try {
          const dto = await updateBookingPointsApi(input.bookingId, {
            pickup: input.pickup,
            dropoff: input.dropoff,
            pickupLat: input.pickupLat,
            pickupLng: input.pickupLng,
            dropoffLat: input.dropoffLat,
            dropoffLng: input.dropoffLng,
          });
          const booking = bookingFromDto(dto);
          setSystemOnline(true);
          setState((prev) => ({
            ...prev,
            bookings: prev.bookings.map((item) => (item.id === booking.id ? { ...item, ...booking, createdAt: item.createdAt } : item)),
          }));
          return { ok: true, booking };
        } catch (error) {
          const failure = error as ApiFailure;
          return { ok: false, message: failure?.message ?? "Could not update meeting points." };
        }
      },
      cancelBooking: async (id) => {
        try {
          const dto = await cancelBookingApi(id);
          const booking = bookingFromDto(dto);
          setSystemOnline(true);
          setState((prev) => ({
            ...prev,
            bookings: prev.bookings.map((item) => (item.id === id ? booking : item)),
          }));
          return { ok: true };
        } catch (error) {
          const failure = error as ApiFailure;
          return { ok: false, message: failure?.message ?? "Could not cancel on the Swift system." };
        }
      },
      addPost: (input) => {
        const id = makeId("POST");
        const post: DriverPost = { ...input, id, status: "scheduled", createdAt: Date.now() };
        const riders = sampleRiders(id, input.mode === "shared" ? 2 : 1);
        const requests: SeatRequest[] = riders.map((rider, index) => ({
          id: makeId("REQ"),
          postId: id,
          passengerName: rider.name,
          phone: rider.phone,
          seats: Math.min(input.seatsTotal, input.mode === "private" ? Math.min(2, input.seatsTotal) : index === 0 ? 2 : 1),
          status: "pending",
        }));
        setState((prev) => ({ ...prev, posts: [post, ...prev.posts], requests: [...requests, ...prev.requests] }));
      },
      acceptRequest: (id) =>
        setState((prev) => {
          const request = prev.requests.find((item) => item.id === id);
          if (!request || request.status !== "pending") return prev;
          const post = prev.posts.find((item) => item.id === request.postId);
          if (!post || post.status !== "scheduled") return prev;
          const taken = heldSeats(post.id, prev.requests);
          if (post.mode === "shared" && taken + request.seats > post.seatsTotal) return prev;
          return {
            ...prev,
            requests: prev.requests.map((item) => {
              if (item.id === id) return { ...item, status: "accepted" };
              if (post.mode === "private" && item.postId === post.id && item.status === "pending") {
                return { ...item, status: "declined" };
              }
              return item;
            }),
          };
        }),
      declineRequest: (id) =>
        setState((prev) => ({
          ...prev,
          requests: prev.requests.map((request) =>
            request.id === id && request.status === "pending" ? { ...request, status: "declined" } : request,
          ),
        })),
      cancelPost: (id) =>
        setState((prev) => ({
          ...prev,
          posts: prev.posts.map((post) => (post.id === id ? { ...post, status: "cancelled" } : post)),
          requests: prev.requests.map((request) =>
            request.postId === id && request.status === "pending" ? { ...request, status: "declined" } : request,
          ),
        })),
      resetDemo: () =>
        setState((prev) => {
          const next = createSeed();
          return { ...next, role: prev.role, profile: prev.profile };
        }),
    }),
    [ready, state, identity, session, systemOnline],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error("useApp must be used inside AppProvider");
  return value;
}
