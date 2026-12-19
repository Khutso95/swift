import { useCallback, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { PulseDot } from "../components/motion";
import { Paper } from "../components/Paper";
import { PassengerAvatar } from "../components/PassengerAvatar";
import { RouteMap } from "../components/RouteMap";
import { StatusPill } from "../components/StatusPill";
import { Eyebrow, Text } from "../components/Text";
import { useApp } from "../context/AppContext";
import { getCity } from "../data/places";
import { formatClock, formatDate, money, todayIso, visibleStatus } from "../lib/format";
import { useStackNav } from "../navigation/useStackNav";
import { colors, fonts } from "../theme";
import type { Booking } from "../types";

export function MyTripsScreen() {
  const { bookings, profile, refreshBookings, systemOnline } = useApp();
  const navigation = useStackNav();
  const tabNav = useNavigation();
  const today = todayIso();

  useFocusEffect(
    useCallback(() => {
      void refreshBookings();
    }, [refreshBookings]),
  );

  const looking = bookings.filter((booking) => booking.paymentStatus === "held" && booking.status !== "cancelled").sort(byDeparture);
  const connected = bookings
    .filter((booking) => booking.paymentStatus !== "held" && booking.paymentStatus !== "refunded" && booking.status !== "cancelled")
    .filter((booking) => {
      const status = visibleStatus(booking, today);
      return status === "confirmed" || status === "enroute";
    })
    .sort(byDeparture);
  const refunded = bookings
    .filter((booking) => booking.paymentStatus === "refunded" || (booking.status === "cancelled" && booking.paymentStatus !== "held"))
    .sort((a, b) => byDeparture(b, a));
  const earlier = bookings
    .filter((booking) => !looking.includes(booking) && !connected.includes(booking) && !refunded.includes(booking))
    .sort((a, b) => byDeparture(b, a));
  const next = connected[0] ?? looking[0];
  const nextFrom = next ? getCity(next.fromId) : undefined;
  const nextTo = next ? getCity(next.toId) : undefined;

  const mapCaption = useMemo(() => {
    if (!next || !nextFrom || !nextTo) return "Book a corridor to track it live on the map";
    return `${next.pickup} → ${next.dropoff} · ${formatDate(next.date)}`;
  }, [next, nextFrom, nextTo]);

  return (
    <Paper>
      <View style={styles.topRow}>
        <View style={styles.topCopy}>
          <Eyebrow>Bookings</Eyebrow>
          <Text style={styles.welcome}>{profile.name.split(" ")[0] || "Passenger"}</Text>
        </View>
        <PassengerAvatar
          name={profile.name}
          photoUri={profile.photoUri}
          size={48}
          onPress={() => tabNav.navigate("Profile" as never)}
        />
      </View>
      <Text style={styles.title}>Bookings</Text>
      <Text style={styles.lead}>
        {systemOnline
          ? "A paid request looks for a driver. They receive the fare when they accept."
          : "Swift system offline — showing the last bookings saved on this phone."}
      </Text>

      {nextFrom && nextTo && next ? (
        <Pressable
          style={styles.map}
          onPress={() => navigation.navigate("TripStatus", { bookingId: next.id })}
        >
          <RouteMap
            from={nextFrom}
            to={nextTo}
            fromCoordinate={
              next.pickupLat != null && next.pickupLng != null
                ? { latitude: next.pickupLat, longitude: next.pickupLng }
                : undefined
            }
            toCoordinate={
              next.dropoffLat != null && next.dropoffLng != null
                ? { latitude: next.dropoffLat, longitude: next.dropoffLng }
                : undefined
            }
            fromLabel={next.pickup || null}
            toLabel={next.dropoff || null}
            height={280}
            movable
            showUserLocation
            showEndpointLabels
            caption={mapCaption}
          />
        </Pressable>
      ) : null}

      {bookings.length === 0 ? (
        <Text style={styles.empty}>No bookings yet. Pay for a seat and Swift looks for a driver.</Text>
      ) : null}
      <Section title="Looking for a driver" live bookings={looking} onOpen={(id) => navigation.navigate("TripStatus", { bookingId: id })} />
      <Section title="Connected" bookings={connected} onOpen={(id) => navigation.navigate("TripStatus", { bookingId: id })} />
      <Section title="Refunded" bookings={refunded} onOpen={(id) => navigation.navigate("TripStatus", { bookingId: id })} />
      <Section title="Earlier" bookings={earlier} onOpen={(id) => navigation.navigate("TripStatus", { bookingId: id })} />
    </Paper>
  );
}

function Section({
  title,
  live = false,
  bookings,
  onOpen,
}: {
  title: string;
  live?: boolean;
  bookings: Booking[];
  onOpen: (id: string) => void;
}) {
  if (bookings.length === 0) return null;
  return (
    <View style={styles.section}>
      <View style={styles.sectionHead}>
        {live ? <PulseDot color={colors.focus} /> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {bookings.map((booking) => {
        const from = getCity(booking.fromId);
        const to = getCity(booking.toId);
        const status = visibleStatus(booking);
        return (
          <Pressable key={booking.id} onPress={() => onOpen(booking.id)} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
            <View style={styles.cardTop}>
              <Text style={styles.date}>{formatDate(booking.date)}</Text>
              <StatusPill status={status} />
            </View>
            <Text style={styles.route}>
              {from?.name ?? "Origin"} to {to?.name ?? "Destination"}
            </Text>
            <Text style={styles.meta}>
              {booking.departureId ? formatClock(booking.departMinutes) : "Time set when a driver accepts"} · {booking.driverName} · {paymentNote(booking)}
            </Text>
            <Text style={styles.trackHint}>{status === "enroute" ? "Track live →" : "Open booking →"}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function paymentNote(booking: Booking) {
  if (booking.paymentStatus === "held") return `${money(booking.total)} held`;
  if (booking.paymentStatus === "refunded") {
    return `Refunded ${money(booking.refundAmount ?? 0)} · Swift kept ${money(booking.serviceFee ?? 0)}`;
  }
  if (booking.paymentStatus === "released") return `${money(booking.total)} paid to the driver`;
  return money(booking.total);
}

function byDeparture(a: Booking, b: Booking) {
  return a.date.localeCompare(b.date) || a.departMinutes - b.departMinutes;
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 4,
  },
  topCopy: {
    flex: 1,
  },
  welcome: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    marginTop: 4,
  },
  title: {
    fontFamily: fonts.bodySemi,
    fontSize: 28,
    lineHeight: 34,
    marginTop: 8,
  },
  lead: {
    color: colors.mute,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 14,
  },
  map: {
    marginBottom: 16,
    borderRadius: 16,
    overflow: "hidden",
  },
  empty: {
    color: colors.inkSoft,
    lineHeight: 22,
    marginTop: 8,
  },
  section: {
    marginTop: 8,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.mute,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 8,
  },
  pressed: {
    backgroundColor: colors.paperDeep,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  date: {
    fontFamily: fonts.bodyMedium,
    color: colors.inkSoft,
    fontSize: 13,
  },
  route: {
    fontFamily: fonts.bodySemi,
    fontSize: 18,
    lineHeight: 24,
    marginTop: 8,
  },
  meta: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 6,
  },
  trackHint: {
    marginTop: 10,
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: colors.focus,
  },
});
