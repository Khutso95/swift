import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Avatar } from "../components/Avatar";
import { Button } from "../components/Button";
import { RiseIn } from "../components/motion";
import { Paper } from "../components/Paper";
import { RouteMap } from "../components/RouteMap";
import { TopBar } from "../components/TopBar";
import { Text } from "../components/Text";
import { driverPinAlongRoute } from "../components/mapGeometry";
import { quote, roadKm, totalFare, vehicleMeta } from "../data/offers";
import { useApp } from "../context/AppContext";
import { getCity } from "../data/places";
import { searchDepartures, type ApiFailure } from "../lib/api";
import { departureToOffer } from "../lib/apiAdapters";
import { formatClock, formatDate, formatDuration, formatKm, modeLabel, money } from "../lib/format";
import type { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";
import type { Offer } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "Results">;

const payments = ["Card · 4242", "Instant EFT"];

export function ResultsScreen({ navigation, route }: Props) {
  const { profile, requestOpenRide } = useApp();
  const { fromId, toId, date, mode, seats } = route.params;
  const from = getCity(fromId);
  const to = getCity(toId);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payment, setPayment] = useState(payments[0]);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    searchDepartures({ fromId, toId, date, mode, seats })
      .then((rows) => {
        if (!alive) return;
        setOffers(rows.map(departureToOffer));
      })
      .catch((err: ApiFailure) => {
        if (!alive) return;
        setOffers([]);
        setError(err?.message ?? "Could not reach the Swift system.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [fromId, toId, date, mode, seats]);

  const driversOnMap = useMemo(() => {
    if (!from || !to) return [];
    return offers.map((offer) => {
      const pin = driverPinAlongRoute(from, to, offer.id);
      return {
        id: offer.id,
        name: offer.driverName,
        rating: offer.driverRating,
        latitude: pin.latitude,
        longitude: pin.longitude,
      };
    });
  }, [from, offers, to]);

  const heldFare = useMemo(() => {
    if (!from || !to || from.province === to.province) return 0;
    const km = roadKm(from, to);
    const unit = quote(km, mode, mode === "shared" ? "minibus" : seats <= 3 ? "sedan" : seats === 4 ? "suv" : "minibus");
    return totalFare(unit, mode, seats);
  }, [from, mode, seats, to]);

  async function payToLook() {
    if (paying || !profile.name.trim() || !profile.phone.trim()) {
      if (!profile.name.trim() || !profile.phone.trim()) {
        Alert.alert("Profile needed", "Add your name and phone before Swift can hold a fare.");
      }
      return;
    }
    setPaying(true);
    try {
      const result = await requestOpenRide({
        fromId,
        toId,
        date,
        mode,
        seats,
        pickup: route.params.pickupAddress ?? "",
        dropoff: route.params.dropoffAddress ?? "",
        payment,
        pickupLat: route.params.pickupLat,
        pickupLng: route.params.pickupLng,
        dropoffLat: route.params.dropoffLat,
        dropoffLng: route.params.dropoffLng,
      });
      if (!result.ok) {
        Alert.alert("Payment failed", result.message);
        return;
      }
      navigation.replace("TripStatus", { bookingId: result.booking.id });
    } finally {
      setPaying(false);
    }
  }

  if (!from || !to) {
    return (
      <Paper header={<TopBar title="Departures" onBack={() => navigation.goBack()} />}>
        <Text>That route is not on the map.</Text>
      </Paper>
    );
  }

  return (
    <Paper
      header={
        <TopBar
          title="Departures"
          subtitle={`${from.province} → ${to.province}`}
          onBack={() => navigation.goBack()}
        />
      }
    >
      <View style={styles.map}>
        <RouteMap
          from={from}
          to={to}
          fromCoordinate={
            route.params.pickupLat != null && route.params.pickupLng != null
              ? { latitude: route.params.pickupLat, longitude: route.params.pickupLng }
              : undefined
          }
          toCoordinate={
            route.params.dropoffLat != null && route.params.dropoffLng != null
              ? { latitude: route.params.dropoffLat, longitude: route.params.dropoffLng }
              : undefined
          }
          fromLabel={route.params.pickupAddress ?? null}
          toLabel={route.params.dropoffAddress ?? null}
          height={260}
          movable
          showUserLocation
          showEndpointLabels
          drivers={driversOnMap}
          caption={
            route.params.pickupAddress && route.params.dropoffAddress
              ? `${route.params.pickupAddress} → ${route.params.dropoffAddress}`
              : `${from.province} to ${to.province} · ${formatKm(roadKm(from, to))} · road route`
          }
          onSelectDriver={(id) => navigation.navigate("TripDetail", { ...route.params, offerId: id })}
        />
      </View>
      <Text style={styles.summary}>
        {formatDate(date)} · {modeLabel(mode)} · {seats} {seats === 1 ? "traveller" : "travellers"}
      </Text>
      {from.province === to.province ? (
        <Text style={styles.empty}>Both cities are in {from.province}. Swift stays interprovincial.</Text>
      ) : null}
      {loading ? <Text style={styles.empty}>Loading departures from the Swift system…</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {!loading && !error && offers.length === 0 && from.province !== to.province ? (
        <View style={styles.emptyBlock}>
          <Text style={styles.payTitle}>Pay the fare first</Text>
          <Text style={styles.empty}>
            Swift starts looking for a driver after {money(heldFare)} is received with {payment}. A driver is paid when they accept. If you cancel, {money(Math.max(0, heldFare - 20))} comes back.
          </Text>
          <View style={styles.payRow}>
            {payments.map((method) => {
              const selected = method === payment;
              return (
                <Pressable key={method} onPress={() => setPayment(method)} style={[styles.payChip, selected && styles.payChipOn]}>
                  <Text style={[styles.payChipText, selected && styles.payChipTextOn]}>{method}</Text>
                </Pressable>
              );
            })}
          </View>
          <Button label={paying ? "Receiving payment…" : `Pay ${money(heldFare)}`} disabled={paying} onPress={() => void payToLook()} />
        </View>
      ) : null}
      {offers.map((offer, index) => (
        <RiseIn key={offer.id} delay={Math.min(index, 6) * 70}>
        <Pressable
          onPress={() => navigation.navigate("TripDetail", { ...route.params, offerId: offer.id })}
          style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
        >
          <View style={styles.cardTop}>
            <View>
              <Text style={styles.time}>{formatClock(offer.departMinutes)}</Text>
              <Text style={styles.arrive}>arrives {formatClock(offer.arriveMinutes)}</Text>
            </View>
            <View style={styles.priceCol}>
              <Text style={styles.price}>{money(offer.price)}</Text>
              <Text style={styles.priceHint}>{offer.mode === "shared" ? "per seat" : "whole car"}</Text>
            </View>
          </View>
          <Text style={styles.meta}>
            {getCity(offer.fromId)?.name ?? offer.fromId} → {getCity(offer.toId)?.name ?? offer.toId}
            {" · "}
            {formatDuration(offer.arriveMinutes - offer.departMinutes)} · {formatKm(offer.km)}
          </Text>
          {offer.pickupOptions[0] ? (
            <Text style={styles.pickup} numberOfLines={1}>
              Fetch at {offer.pickupOptions[0]}
            </Text>
          ) : null}
          <View style={styles.driver}>
            <Avatar name={offer.driverName} size={36} />
            <View style={styles.driverCopy}>
              <Text style={styles.driverName} numberOfLines={1}>
                {offer.driverName}
              </Text>
              <Text style={styles.vehicle} numberOfLines={1}>
                {offer.vehicleName} · {vehicleMeta[offer.vehicleType].label}
              </Text>
            </View>
            <View style={styles.ratingPill}>
              <Ionicons name="star" size={12} color={colors.primaryText} />
              <Text style={styles.rating}>{offer.driverRating.toFixed(1)}</Text>
            </View>
          </View>
          <View style={styles.seatRow}>
            <Text style={styles.seats}>
              {offer.mode === "shared" ? `${offer.seatsLeft} seats open` : `${offer.capacity} seats in the car`}
            </Text>
            {offer.mode === "shared" && offer.seatsLeft <= 2 ? <Text style={styles.scarce}>Almost full</Text> : null}
          </View>
        </Pressable>
        </RiseIn>
      ))}
    </Paper>
  );
}

const styles = StyleSheet.create({
  map: {
    marginBottom: 14,
  },
  summary: {
    color: colors.mute,
    marginBottom: 14,
    fontSize: 14,
  },
  pickup: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 4,
    marginBottom: 10,
  },
  emptyBlock: {
    gap: 14,
    marginTop: 8,
  },
  payTitle: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    color: colors.ink,
  },
  payRow: {
    flexDirection: "row",
    gap: 8,
  },
  payChip: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: colors.card,
  },
  payChipOn: {
    backgroundColor: colors.ink,
    borderColor: colors.ink,
  },
  payChipText: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
  },
  payChipTextOn: {
    color: colors.primaryText,
  },
  empty: {
    color: colors.inkSoft,
    fontSize: 16,
    lineHeight: 22,
  },
  error: {
    color: colors.clay,
    marginBottom: 12,
    lineHeight: 20,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 16,
    marginBottom: 10,
  },
  cardPressed: {
    backgroundColor: colors.paperDeep,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  time: {
    fontFamily: fonts.bodySemi,
    fontSize: 26,
    lineHeight: 30,
  },
  arrive: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 2,
  },
  priceCol: {
    alignItems: "flex-end",
  },
  price: {
    fontFamily: fonts.bodySemi,
    fontSize: 20,
  },
  priceHint: {
    color: colors.mute,
    fontSize: 12,
  },
  meta: {
    marginTop: 10,
    color: colors.amberDeep,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  driver: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 14,
  },
  driverCopy: {
    flex: 1,
  },
  driverName: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
  },
  vehicle: {
    color: colors.mute,
    fontSize: 13,
  },
  ratingPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.ink,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  rating: {
    fontFamily: fonts.bodySemi,
    color: colors.primaryText,
    fontSize: 13,
  },
  seatRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  seats: {
    color: colors.inkSoft,
    fontSize: 13,
  },
  scarce: {
    fontFamily: fonts.bodySemi,
    color: colors.clay,
    fontSize: 12,
  },
});
