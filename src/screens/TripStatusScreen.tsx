import * as Location from "expo-location";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AddressField } from "../components/AddressField";
import { AddressSearchSheet } from "../components/AddressSearchSheet";
import { Button } from "../components/Button";
import type { LatLng } from "../components/mapGeometry";
import { Paper } from "../components/Paper";
import { RouteMap } from "../components/RouteMap";
import { StatusPill } from "../components/StatusPill";
import { Ticket } from "../components/Ticket";
import { TopBar } from "../components/TopBar";
import { Text } from "../components/Text";
import { useApp } from "../context/AppContext";
import { getCity } from "../data/places";
import { reverseGeocode } from "../lib/address";
import { getBookingLocation, type LocationDto } from "../lib/api";
import { formatClock, formatDateLong, formatDuration, formatKm, modeLabel, money, type VisibleStatus } from "../lib/format";
import { meetingLabel } from "../lib/meetingPoints";
import type { PlaceSuggestion } from "../lib/placesSearch";
import { pointAlongPath } from "../lib/roadRoute";
import { bookingTrack, liveVehiclePin, withLiveGps } from "../lib/tracking";
import { useRoadRoute } from "../hooks/useRoadRoute";
import type { RootStackParamList } from "../navigation/types";
import { colors, fonts, space } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "TripStatus">;

const steps: { id: VisibleStatus; title: string; body: string }[] = [
  { id: "confirmed", title: "Booked", body: "Your seat is held for this corridor." },
  { id: "enroute", title: "On the road", body: "Follow the vehicle on the map." },
  { id: "completed", title: "Arrived", body: "This crossing is done." },
];

export function TripStatusScreen({ navigation, route }: Props) {
  const { bookings, cancelBooking, updateBookingPoints } = useApp();
  const booking = bookings.find((item) => item.id === route.params.bookingId);
  const waitingForDriver = Boolean(booking && booking.paymentStatus === "held" && !booking.departureId);
  const from = booking ? getCity(booking.fromId) : undefined;
  const to = booking ? getCity(booking.toId) : undefined;
  const [now, setNow] = useState(() => new Date());
  const [liveFix, setLiveFix] = useState<LocationDto | null>(null);
  const [editing, setEditing] = useState<"from" | "to" | null>(null);
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  const [savingPoints, setSavingPoints] = useState(false);
  const [locating, setLocating] = useState(false);
  const [mapFocusKey, setMapFocusKey] = useState(0);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(tick);
  }, []);

  useEffect(() => {
    if (!booking?.id || booking.status === "cancelled") {
      setLiveFix(null);
      return;
    }

    let cancelled = false;
    const pull = async () => {
      try {
        const fix = await getBookingLocation(booking.id);
        if (!cancelled) setLiveFix(fix?.live ? fix : null);
      } catch {
        if (!cancelled) setLiveFix(null);
      }
    };

    void pull();
    const poll = setInterval(() => void pull(), 5_000);
    return () => {
      cancelled = true;
      clearInterval(poll);
    };
  }, [booking?.id, booking?.status]);

  const pickupCoord: LatLng | null = useMemo(() => {
    if (!booking || !from) return null;
    if (booking.pickupLat != null && booking.pickupLng != null) {
      return { latitude: booking.pickupLat, longitude: booking.pickupLng };
    }
    return { latitude: from.lat, longitude: from.lng };
  }, [booking, from]);

  const dropoffCoord: LatLng | null = useMemo(() => {
    if (!booking || !to) return null;
    if (booking.dropoffLat != null && booking.dropoffLng != null) {
      return { latitude: booking.dropoffLat, longitude: booking.dropoffLng };
    }
    return { latitude: to.lat, longitude: to.lng };
  }, [booking, to]);

  const roadRoute = useRoadRoute(pickupCoord, dropoffCoord, { enabled: Boolean(booking && from && to) });

  const schedule = useMemo(() => (booking ? bookingTrack(booking, now) : null), [booking, now]);
  const track = useMemo(
    () => (schedule ? withLiveGps(schedule, liveFix) : null),
    [schedule, liveFix],
  );
  const vehicle = useMemo(() => {
    if (!booking || !from || !to || !track || track.status === "cancelled" || waitingForDriver) return [];
    const etaLabel = track.minutesToArrive > 0 ? `${Math.max(1, Math.round(track.minutesToArrive))} min` : undefined;
    if (track.source === "live" && liveFix) {
      return [
        liveVehiclePin(
          booking,
          { latitude: liveFix.latitude, longitude: liveFix.longitude, heading: liveFix.heading },
          { etaLabel },
        ),
      ];
    }
    const progress = track.status === "confirmed" ? 0.04 : track.progress;
    const path = roadRoute?.coordinates;
    const point =
      path && path.length >= 2
        ? pointAlongPath(path, progress)
        : {
            latitude: from.lat + (to.lat - from.lat) * progress,
            longitude: from.lng + (to.lng - from.lng) * progress,
          };
    return [
      {
        id: booking.id,
        name: booking.driverName,
        rating: booking.driverRating,
        latitude: point.latitude,
        longitude: point.longitude,
        etaLabel,
      },
    ];
  }, [booking, from, liveFix, roadRoute?.coordinates, to, track, waitingForDriver]);

  if (!booking || !from || !to || !track) {
    return (
      <Paper header={<TopBar title="Track booking" onBack={() => navigation.goBack()} />}>
        <Text>This trip is not on this phone.</Text>
      </Paper>
    );
  }

  const status = waitingForDriver ? "confirmed" : track.status;
  const headline = waitingForDriver ? "Looking for a driver" : track.headline;
  const detail = waitingForDriver
    ? `${money(booking.total)} is held. A driver on this corridor is paid when they accept.`
    : track.detail;
  const current = steps.findIndex((step) => step.id === status);
  const canCancel = status === "confirmed" || status === "enroute";
  const canEditPoints = status === "confirmed" || status === "enroute";
  const mapCaption = editing
    ? editing === "from"
      ? "Pickup mode · drag the pin or search a real address"
      : "Drop-off mode · drag the pin or search a real address"
    : status === "cancelled"
      ? undefined
      : status === "enroute"
        ? `${track.etaLabel} · road route`
        : `${booking.pickup} → ${booking.dropoff}`;

  async function savePoint(role: "from" | "to", point: LatLng, label?: string) {
    if (!booking || !from || !to || savingPoints) return;
    setSavingPoints(true);
    const resolved = label ?? (await reverseGeocode(point)) ?? meetingLabel(role === "from" ? from : to, point, role === "from" ? "pickup" : "dropoff");
    const result = await updateBookingPoints(
      role === "from"
        ? {
            bookingId: booking.id,
            pickup: resolved,
            pickupLat: point.latitude,
            pickupLng: point.longitude,
          }
        : {
            bookingId: booking.id,
            dropoff: resolved,
            dropoffLat: point.latitude,
            dropoffLng: point.longitude,
          },
    );
    setSavingPoints(false);
    if (!result.ok) Alert.alert("Could not update", result.message);
  }

  async function selectPlace(role: "from" | "to", place: PlaceSuggestion) {
    const label = place.secondary ? `${place.label}, ${place.secondary}` : place.label;
    await savePoint(role, { latitude: place.latitude, longitude: place.longitude }, label);
    setPicking(null);
    setEditing(null);
  }

  async function fetchMeHere() {
    setEditing("from");
    setLocating(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Location needed", "Allow location so the driver can fetch you where you are.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await savePoint("from", { latitude: position.coords.latitude, longitude: position.coords.longitude });
      setMapFocusKey((key) => key + 1);
    } catch {
      Alert.alert("Location failed", "Could not read your position. Search an address instead.");
    } finally {
      setLocating(false);
    }
  }

  return (
    <Paper header={<TopBar title="Track booking" subtitle={booking.id} onBack={() => navigation.goBack()} />}>
      {canEditPoints ? (
        <>
          <View style={styles.places}>
            <AddressField
              label="Fetch me at"
              value={booking.pickup}
              onPress={() => setPicking("from")}
              placeholder="Search pickup address"
            />
            <View style={styles.gap} />
            <AddressField
              label="Drop me at"
              value={booking.dropoff}
              onPress={() => setPicking("to")}
              placeholder="Search drop-off address"
            />
          </View>
          <AddressSearchSheet
            visible={picking !== null}
            title={picking === "to" ? "Drop-off" : "Pickup"}
            initialQuery={picking === "to" ? booking.dropoff : booking.pickup}
            near={picking === "to" ? dropoffCoord ?? pickupCoord : pickupCoord}
            showCurrentLocation={picking === "from"}
            onClose={() => setPicking(null)}
            onSelect={(place) => {
              if (!picking) return;
              void selectPlace(picking, place);
            }}
          />
          <View style={styles.editRow}>
            <Pressable
              onPress={() => setEditing((prev) => (prev === "from" ? null : "from"))}
              style={[styles.editChip, editing === "from" && styles.editChipOn]}
            >
              <Text style={[styles.editChipText, editing === "from" && styles.editChipTextOn]}>Edit pickup pin</Text>
            </Pressable>
            <Pressable
              onPress={() => setEditing((prev) => (prev === "to" ? null : "to"))}
              style={[styles.editChip, editing === "to" && styles.editChipOn]}
            >
              <Text style={[styles.editChipText, editing === "to" && styles.editChipTextOn]}>Edit drop-off pin</Text>
            </Pressable>
            <Pressable onPress={() => void fetchMeHere()} style={[styles.editChip, styles.editChipAccent]}>
              <Text style={[styles.editChipText, styles.editChipTextAccent]}>
                {locating ? "Locating…" : "My location"}
              </Text>
            </Pressable>
          </View>
        </>
      ) : null}
      <View style={[styles.map, canEditPoints && styles.mapAfterEdit]}>
        <RouteMap
          key={`track-${mapFocusKey}`}
          from={from}
          to={to}
          fromCoordinate={pickupCoord}
          toCoordinate={dropoffCoord}
          fromLabel={booking.pickup || null}
          toLabel={booking.dropoff || null}
          path={roadRoute?.coordinates}
          height={340}
          bleed
          movable
          editable={Boolean(editing)}
          editing={editing}
          showUserLocation
          showEndpointLabels
          caption={mapCaption}
          routeProgress={status === "cancelled" ? 0 : track.progress}
          drivers={editing ? [] : vehicle}
          onPickCoordinate={(point) => {
            if (!editing) return;
            void savePoint(editing, point);
          }}
          onDragEnd={(role, point) => void savePoint(role, point)}
        />
      </View>

      <View style={styles.liveCard}>
        <View style={styles.liveTop}>
          <StatusPill status={status} />
          <Text style={styles.eta}>{track.etaLabel}</Text>
        </View>
        <View style={styles.sourceRow}>
          <View style={[styles.sourcePill, track.source === "live" ? styles.sourceLive : styles.sourceSchedule]}>
            <Text style={[styles.sourceText, track.source === "live" && styles.sourceTextLive]}>
              {track.source === "live" ? "Live GPS" : "Schedule estimate"}
            </Text>
          </View>
        </View>
        <Text style={styles.headline}>{headline}</Text>
        <Text style={styles.detail}>{detail}</Text>
        {status !== "cancelled" ? (
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${Math.round(track.progress * 100)}%` }]} />
          </View>
        ) : null}
        {status !== "cancelled" ? <Text style={styles.progressLabel}>{track.progressLabel}</Text> : null}
      </View>

      <Ticket
        modeLabel={modeLabel(booking.mode)}
        from={from.name}
        to={to.name}
        fromProvince={from.province}
        toProvince={to.province}
        depart={waitingForDriver ? "Open" : formatClock(booking.departMinutes)}
        arrive={waitingForDriver ? "When accepted" : formatClock(booking.arriveMinutes)}
        meta={`${formatDateLong(booking.date)} · ${formatDuration(booking.arriveMinutes - booking.departMinutes)} · ${formatKm(booking.km)}`}
      />

      {status === "cancelled" ? (
        <View style={styles.cancelled}>
          <Text style={styles.cancelledText}>This booking was cancelled. The seat is released in the demo.</Text>
        </View>
      ) : (
        <View style={styles.steps}>
          {steps.map((step, index) => {
            const reached = current >= 0 && index <= current;
            return (
              <View key={step.id} style={styles.step}>
                <View style={[styles.dot, reached && styles.dotOn]} />
                <View style={styles.stepCopy}>
                  <Text style={[styles.stepTitle, !reached && styles.dim]}>{step.title}</Text>
                  <Text style={styles.stepBody}>
                    {waitingForDriver && step.id === "confirmed" ? "Swift is looking on this corridor." : step.body}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      )}

      <View style={styles.facts}>
        <Fact
          label="Pickup"
          value={waitingForDriver ? booking.pickup : `${booking.pickup} · be there by ${formatClock(Math.max(0, booking.departMinutes - 15))}`}
        />
        <Fact label="Drop-off" value={booking.dropoff} />
        <Fact
          label="Driver"
          value={
            waitingForDriver
              ? "Looking for a driver"
              : `${booking.driverName} · ★ ${booking.driverRating.toFixed(1)} · ${booking.driverPhone}`
          }
        />
        {waitingForDriver ? null : <Fact label="Vehicle" value={`${booking.vehicleName} · ${booking.plate}`} />}
        <Fact label="Payment" value={paymentLine(booking)} />
      </View>
      <Text style={styles.demo}>
        {track.source === "live"
          ? "Map follows the driver’s live GPS on a real road route. Falls back to the schedule if the fix goes stale."
          : "Waiting for the driver to share live GPS. Until then the map follows the booked schedule on roads."}
      </Text>
      {canCancel ? (
        <View style={styles.cancel}>
          <Button
            label="Cancel trip"
            tone="danger"
            onPress={() =>
              Alert.alert("Cancel this trip?", "You won't take the ride. The fare comes back, less a R20 Swift fee.", [
                { text: "Keep it", style: "cancel" },
                {
                  text: "Cancel trip",
                  style: "destructive",
                  onPress: () => {
                    void cancelBooking(booking.id);
                  },
                },
              ])
            }
          />
        </View>
      ) : null}
    </Paper>
  );
}

function paymentLine(booking: {
  payment: string;
  paymentStatus?: string;
  total: number;
  refundAmount?: number;
  serviceFee?: number;
}) {
  if (booking.paymentStatus === "refunded") {
    return `Refunded ${money(booking.refundAmount ?? 0)} · Swift kept ${money(booking.serviceFee ?? 0)}`;
  }
  if (booking.paymentStatus === "released") {
    return `Paid to the driver · ${booking.payment} · ${money(booking.total)}`;
  }
  return `Held for the driver · ${booking.payment} · ${money(booking.total)}`;
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  places: {
    marginBottom: 4,
  },
  gap: {
    height: 8,
  },
  editRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
    marginBottom: 10,
  },
  editChip: {
    backgroundColor: colors.paperDeep,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  editChipOn: {
    backgroundColor: colors.ink,
  },
  editChipAccent: {
    backgroundColor: colors.focus,
  },
  editChipText: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: colors.ink,
  },
  editChipTextOn: {
    color: colors.primaryText,
  },
  editChipTextAccent: {
    color: colors.ink,
  },
  map: {
    marginHorizontal: -space[5],
    marginTop: -space[3],
    marginBottom: 14,
  },
  mapAfterEdit: {
    marginTop: 0,
  },
  liveCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 14,
  },
  liveTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  sourceRow: {
    marginTop: 10,
  },
  sourcePill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  sourceLive: {
    backgroundColor: colors.focus,
  },
  sourceSchedule: {
    backgroundColor: colors.paperDeep,
  },
  sourceText: {
    fontFamily: fonts.bodySemi,
    fontSize: 11,
    letterSpacing: 0.4,
    textTransform: "uppercase",
    color: colors.mute,
  },
  sourceTextLive: {
    color: colors.ink,
  },
  eta: {
    flexShrink: 1,
    textAlign: "right",
    color: colors.inkSoft,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
  },
  headline: {
    fontFamily: fonts.display,
    fontSize: 28,
    lineHeight: 32,
    marginTop: 12,
  },
  detail: {
    color: colors.inkSoft,
    lineHeight: 20,
    marginTop: 6,
  },
  progressTrack: {
    height: 6,
    borderRadius: 999,
    backgroundColor: colors.paperDeep,
    marginTop: 14,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: colors.focus,
  },
  progressLabel: {
    marginTop: 8,
    color: colors.mute,
    fontSize: 12,
    fontFamily: fonts.bodySemi,
  },
  cancelled: {
    marginTop: 14,
    backgroundColor: colors.claySoft,
    borderRadius: 14,
    padding: 14,
  },
  cancelledText: {
    color: colors.clay,
    lineHeight: 20,
  },
  steps: {
    marginTop: 18,
    gap: 14,
  },
  step: {
    flexDirection: "row",
    gap: 12,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.line,
    marginTop: 4,
    backgroundColor: colors.card,
  },
  dotOn: {
    backgroundColor: colors.amber,
    borderColor: colors.amber,
  },
  stepCopy: {
    flex: 1,
  },
  stepTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
  },
  dim: {
    color: colors.mute,
  },
  stepBody: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 2,
  },
  facts: {
    marginTop: 8,
  },
  fact: {
    marginTop: 14,
  },
  factLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    color: colors.mute,
  },
  factValue: {
    marginTop: 3,
    fontSize: 16,
    lineHeight: 22,
  },
  demo: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 14,
  },
  cancel: {
    marginTop: 18,
  },
});
