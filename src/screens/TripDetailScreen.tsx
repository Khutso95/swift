import * as Location from "expo-location";
import { useEffect, useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { AddressField } from "../components/AddressField";
import { AddressSearchSheet } from "../components/AddressSearchSheet";
import { Avatar } from "../components/Avatar";
import { Button } from "../components/Button";
import { WrapChips } from "../components/Controls";
import type { LatLng } from "../components/mapGeometry";
import { Paper } from "../components/Paper";
import { driverPinAlongRoute } from "../components/mapGeometry";
import { RouteMap } from "../components/RouteMap";
import { Ticket } from "../components/Ticket";
import { TopBar } from "../components/TopBar";
import { Text } from "../components/Text";
import { rideNotes, totalFare, vehicleMeta } from "../data/offers";
import { getCity } from "../data/places";
import { geocodeAddress, reverseGeocode } from "../lib/address";
import { getDeparture, type ApiFailure } from "../lib/api";
import { departureToOffer } from "../lib/apiAdapters";
import { meetingLabel } from "../lib/meetingPoints";
import type { PlaceSuggestion } from "../lib/placesSearch";
import { formatClock, formatDateLong, formatDuration, formatKm, modeLabel, money } from "../lib/format";
import type { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";
import type { Offer } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "TripDetail">;

export function TripDetailScreen({ navigation, route }: Props) {
  const [offer, setOffer] = useState<Offer | null>(null);
  const [pickup, setPickup] = useState("");
  const [dropoff, setDropoff] = useState("");
  const [pickupCoord, setPickupCoord] = useState<LatLng | null>(null);
  const [dropoffCoord, setDropoffCoord] = useState<LatLng | null>(null);
  const [editing, setEditing] = useState<"from" | "to">("from");
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const from = getCity(route.params.fromId);
  const to = getCity(route.params.toId);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(null);
    getDeparture(route.params.offerId)
      .then((row) => {
        if (!alive) return;
        const next = departureToOffer(row);
        setOffer(next);
        const seedPickup =
          route.params.pickupAddress?.trim() ||
          (route.params.pickupLat != null && route.params.pickupLng != null && from
            ? meetingLabel(from, { latitude: route.params.pickupLat, longitude: route.params.pickupLng }, "pickup")
            : (next.pickupOptions[0] ?? ""));
        const seedDropoff =
          route.params.dropoffAddress?.trim() ||
          (route.params.dropoffLat != null && route.params.dropoffLng != null && to
            ? meetingLabel(to, { latitude: route.params.dropoffLat, longitude: route.params.dropoffLng }, "dropoff")
            : (next.dropoffOptions[0] ?? ""));
        setPickup(seedPickup);
        setDropoff(seedDropoff);
        setPickupCoord(
          route.params.pickupLat != null && route.params.pickupLng != null
            ? { latitude: route.params.pickupLat, longitude: route.params.pickupLng }
            : from
              ? { latitude: from.lat, longitude: from.lng }
              : null,
        );
        setDropoffCoord(
          route.params.dropoffLat != null && route.params.dropoffLng != null
            ? { latitude: route.params.dropoffLat, longitude: route.params.dropoffLng }
            : to
              ? { latitude: to.lat, longitude: to.lng }
              : null,
        );
      })
      .catch((err: ApiFailure) => {
        if (!alive) return;
        setOffer(null);
        setError(err?.message ?? "This departure is no longer listed.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [from, route.params.dropoffLat, route.params.dropoffLng, route.params.offerId, route.params.pickupLat, route.params.pickupLng, to]);

  const driverPin = useMemo(() => {
    if (!offer || !from || !to) return [];
    return [
      {
        id: offer.id,
        name: offer.driverName,
        rating: offer.driverRating,
        ...driverPinAlongRoute(from, to, offer.id),
      },
    ];
  }, [from, offer, to]);

  if (loading) {
    return (
      <Paper header={<TopBar title="Departure" onBack={() => navigation.goBack()} />}>
        <Text>Loading from the Swift system…</Text>
      </Paper>
    );
  }

  if (!offer || !from || !to) {
    return (
      <Paper header={<TopBar title="Departure" onBack={() => navigation.goBack()} />}>
        <Text>{error ?? "This departure is no longer listed."}</Text>
      </Paper>
    );
  }

  const total = totalFare(offer.price, offer.mode, route.params.seats);
  const notes = rideNotes(offer.km);
  const hint = offer.mode === "shared" ? `${route.params.seats} ${route.params.seats === 1 ? "seat" : "seats"}` : "Whole car";

  function chooseCatalogPickup(value: string) {
    setPickup(value);
    setPickupCoord({ latitude: from!.lat, longitude: from!.lng });
  }

  function chooseCatalogDropoff(value: string) {
    setDropoff(value);
    setDropoffCoord({ latitude: to!.lat, longitude: to!.lng });
  }

  async function applyPin(role: "from" | "to", point: LatLng) {
    const resolved = await reverseGeocode(point);
    if (role === "from") {
      setPickupCoord(point);
      setPickup(resolved ?? meetingLabel(from!, point, "pickup"));
      return;
    }
    setDropoffCoord(point);
    setDropoff(resolved ?? meetingLabel(to!, point, "dropoff"));
  }

  async function selectPlace(role: "from" | "to", place: PlaceSuggestion) {
    const label = place.secondary ? `${place.label}, ${place.secondary}` : place.label;
    const point = { latitude: place.latitude, longitude: place.longitude };
    if (role === "from") {
      setPickupCoord(point);
      setPickup(label);
      setEditing("to");
    } else {
      setDropoffCoord(point);
      setDropoff(label);
      setEditing("from");
    }
    setPicking(null);
  }

  async function fetchMeHere() {
    setLocating(true);
    setEditing("from");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Location needed", "Allow location so the driver can fetch you where you are.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await applyPin("from", { latitude: position.coords.latitude, longitude: position.coords.longitude });
    } catch {
      Alert.alert("Location failed", "Could not read your position. Type your address or drag the pickup pin.");
    } finally {
      setLocating(false);
    }
  }

  async function continueCheckout() {
    const address = pickup.trim();
    if (address.length < 3) {
      Alert.alert("Fetch address needed", "Enter the address where the driver should fetch you.");
      return;
    }
    let lat = pickupCoord?.latitude;
    let lng = pickupCoord?.longitude;
    if (lat == null || lng == null) {
      setResolving(true);
      try {
        const point = await geocodeAddress(address, from ? { latitude: from.lat, longitude: from.lng } : null);
        if (point) {
          lat = point.latitude;
          lng = point.longitude;
          setPickupCoord(point);
        }
      } finally {
        setResolving(false);
      }
    }
    navigation.navigate("Checkout", {
      ...route.params,
      pickup: address,
      dropoff: dropoff.trim() || dropoff,
      pickupLat: lat,
      pickupLng: lng,
      dropoffLat: dropoffCoord?.latitude,
      dropoffLng: dropoffCoord?.longitude,
    });
  }

  return (
    <Paper
      header={<TopBar title="This departure" subtitle={formatDateLong(offer.date)} onBack={() => navigation.goBack()} />}
      footer={
        <View style={styles.footer}>
          <View>
            <Text style={styles.total}>{money(total)}</Text>
            <Text style={styles.totalHint}>{hint}</Text>
          </View>
          <View style={styles.footerButton}>
            <Button
              label={resolving ? "Finding address…" : "Continue"}
              tone="amber"
              disabled={resolving}
              onPress={() => void continueCheckout()}
            />
          </View>
        </View>
      }
    >
      <Text style={styles.lede}>Search a real street address, or drag the pins on the map.</Text>
      <View style={styles.places}>
        <AddressField
          label="Fetch me at"
          value={pickup}
          onPress={() => setPicking("from")}
          placeholder="Street, suburb, city"
        />
        <View style={styles.gap} />
        <AddressField
          label="Drop me at"
          value={dropoff}
          onPress={() => setPicking("to")}
          placeholder="Street, suburb, city"
        />
      </View>
      <AddressSearchSheet
        visible={picking !== null}
        title={picking === "to" ? "Drop-off" : "Pickup"}
        initialQuery={picking === "to" ? dropoff : pickup}
        near={picking === "to" ? dropoffCoord ?? pickupCoord : pickupCoord}
        showCurrentLocation={picking === "from"}
        onClose={() => setPicking(null)}
        onSelect={(place) => {
          if (!picking) return;
          void selectPlace(picking, place);
        }}
      />

      <View style={styles.editRow}>
        <Pressable onPress={() => setEditing("from")} style={[styles.editChip, editing === "from" && styles.editChipOn]}>
          <Text style={[styles.editChipText, editing === "from" && styles.editChipTextOn]}>Edit pickup pin</Text>
        </Pressable>
        <Pressable onPress={() => setEditing("to")} style={[styles.editChip, editing === "to" && styles.editChipOn]}>
          <Text style={[styles.editChipText, editing === "to" && styles.editChipTextOn]}>Edit drop-off pin</Text>
        </Pressable>
        <Pressable onPress={() => void fetchMeHere()} style={[styles.editChip, styles.editChipAccent]}>
          <Text style={[styles.editChipText, styles.editChipTextAccent]}>
            {locating ? "Locating…" : "My location"}
          </Text>
        </Pressable>
      </View>
      <Text style={styles.editHint}>
        {editing === "from"
          ? "Pickup mode · drag the black pin or tap the map where the driver should fetch you."
          : "Drop-off mode · drag the destination pin or tap the map."}
      </Text>

      <View style={styles.map}>
        <RouteMap
          from={from}
          to={to}
          fromCoordinate={pickupCoord}
          toCoordinate={dropoffCoord}
          fromLabel={pickup || null}
          toLabel={dropoff || null}
          height={280}
          movable
          editable
          editing={editing}
          showUserLocation
          showEndpointLabels
          drivers={driverPin}
          caption={pickup && dropoff ? `${pickup} → ${dropoff}` : "Set both addresses on the road map"}
          onPickCoordinate={(point) => void applyPin(editing, point)}
          onDragEnd={(role, point) => void applyPin(role, point)}
        />
      </View>
      <Ticket
        modeLabel={modeLabel(offer.mode)}
        from={from.name}
        to={to.name}
        fromProvince={from.province}
        toProvince={to.province}
        depart={formatClock(offer.departMinutes)}
        arrive={formatClock(offer.arriveMinutes)}
        meta={`${formatDuration(offer.arriveMinutes - offer.departMinutes)} · ${formatKm(offer.km)}`}
        footer={
          <View style={styles.driver}>
            <Avatar name={offer.driverName} size={42} />
            <View style={styles.driverCopy}>
              <Text style={styles.driverName}>{offer.driverName}</Text>
              <Text style={styles.driverMeta}>
                {offer.driverRating.toFixed(1)} · {offer.driverTrips} crossings
              </Text>
            </View>
          </View>
        }
      />
      {offer.arriveMinutes >= 1440 ? <Text style={styles.nextDay}>Arrival time with +1 is the next day.</Text> : null}

      <View style={styles.block}>
        <Text style={styles.vehicle}>
          {offer.vehicleName} · {vehicleMeta[offer.vehicleType].label}
        </Text>
        <Text style={styles.plate}>{offer.plate}</Text>
        <Text style={styles.blurb}>{vehicleMeta[offer.vehicleType].blurb}</Text>
      </View>

      <Note title="On the road" body={notes.stops} />
      <Note title="Bags" body={notes.luggage} />
      <Note title="Pickup" body="Be ready at your pin 15 minutes before departure so the driver can fetch you." />

      <Text style={styles.section}>Or pick a common stop in {from.name}</Text>
      <WrapChips options={offer.pickupOptions} value={pickup} onChange={chooseCatalogPickup} />
      <Text style={styles.section}>Or pick a common stop in {to.name}</Text>
      <WrapChips options={offer.dropoffOptions} value={dropoff} onChange={chooseCatalogDropoff} />
      <Text style={styles.phone}>
        Your fetch address goes on the ticket so {offer.driverName} can meet you there · {offer.driverPhone}
      </Text>
    </Paper>
  );
}

function Note({ title, body }: { title: string; body: string }) {
  return (
    <View style={styles.note}>
      <View style={styles.noteMark} />
      <View style={styles.noteCopy}>
        <Text style={styles.noteTitle}>{title}</Text>
        <Text style={styles.noteBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lede: {
    color: colors.mute,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 12,
  },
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
    marginBottom: 8,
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
  editHint: {
    color: colors.mute,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  addressAction: {
    marginTop: -8,
    marginBottom: 14,
  },
  addressActionText: {
    fontFamily: fonts.bodySemi,
    color: colors.focus,
    fontSize: 14,
  },
  map: {
    marginBottom: 14,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  footerButton: {
    flex: 1,
  },
  total: {
    fontFamily: fonts.bodySemi,
    fontSize: 22,
  },
  totalHint: {
    color: colors.mute,
    fontSize: 13,
  },
  driver: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  driverCopy: {
    flex: 1,
  },
  driverName: {
    fontFamily: fonts.bodySemi,
    color: colors.primaryText,
    fontSize: 16,
  },
  driverMeta: {
    color: colors.paperMute,
    fontSize: 13,
    marginTop: 2,
  },
  nextDay: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 10,
  },
  block: {
    marginTop: 18,
  },
  vehicle: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
  },
  plate: {
    color: colors.inkSoft,
    marginTop: 2,
  },
  blurb: {
    color: colors.mute,
    marginTop: 2,
    fontSize: 14,
  },
  note: {
    flexDirection: "row",
    gap: 12,
    marginTop: 14,
  },
  noteMark: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.amber,
    marginTop: 6,
  },
  noteCopy: {
    flex: 1,
  },
  noteTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
  },
  noteBody: {
    color: colors.inkSoft,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2,
  },
  section: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    marginTop: 22,
    marginBottom: 10,
  },
  phone: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 16,
    lineHeight: 18,
  },
});
