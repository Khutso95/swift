import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, Animated, Pressable, StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AddressField } from "../components/AddressField";
import { AddressSearchSheet } from "../components/AddressSearchSheet";
import { Button } from "../components/Button";
import { ChoiceRow, DateStrip, Stepper } from "../components/Controls";
import type { LatLng } from "../components/mapGeometry";
import { Paper } from "../components/Paper";
import { PassengerAvatar } from "../components/PassengerAvatar";
import { RouteMap } from "../components/RouteMap";
import { Eyebrow, Text } from "../components/Text";
import { useApp } from "../context/AppContext";
import { corridors, getCity, nearestCity } from "../data/places";
import { durationMinutes, quote, rideNotes, roadKm } from "../data/offers";
import { reverseGeocode } from "../lib/address";
import type { PlaceSuggestion } from "../lib/placesSearch";
import { formatDateLong, formatDuration, formatKm, money, todayIso } from "../lib/format";
import { loadRecentRoutes, rememberRoute, type RecentRoute } from "../lib/recentRoutes";
import { RiseIn } from "../components/motion";
import { useStackNav } from "../navigation/useStackNav";
import { colors, fonts } from "../theme";
import type { RideMode } from "../types";

export function SearchScreen() {
  const { profile } = useApp();
  const navigation = useStackNav();
  const tabNav = useNavigation();
  const home = getCity(profile.homeCityId) ?? getCity("jhb")!;
  const [fromAddress, setFromAddress] = useState("");
  const [toAddress, setToAddress] = useState("");
  const [fromId, setFromId] = useState(home.id);
  const [toId, setToId] = useState<string | null>(null);
  const [fromCoord, setFromCoord] = useState<LatLng>({ latitude: home.lat, longitude: home.lng });
  const [toCoord, setToCoord] = useState<LatLng | null>(null);
  const [date, setDate] = useState(todayIso());
  const [mode, setMode] = useState<RideMode>("shared");
  const [seats, setSeats] = useState(1);
  const [editing, setEditing] = useState<"from" | "to">("from");
  const [picking, setPicking] = useState<"from" | "to" | null>(null);
  const [locating, setLocating] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [recent, setRecent] = useState<RecentRoute[]>([]);
  const swapSpin = useRef(new Animated.Value(0)).current;

  const from = getCity(fromId);
  const to = toId ? getCity(toId) : undefined;
  const sameProvince = Boolean(from && to && from.province === to.province);
  const km =
    fromCoord && toCoord && from && to && !sameProvince
      ? roadKm(
          { lat: fromCoord.latitude, lng: fromCoord.longitude },
          { lat: toCoord.latitude, lng: toCoord.longitude },
        )
      : 0;

  useEffect(() => {
    void loadRecentRoutes().then(setRecent);
  }, []);

  const estimate = useMemo(() => {
    if (km <= 0) return null;
    return {
      shared: quote(km, "shared", "minibus") * seats,
      privateFare: quote(km, "private", seats <= 3 ? "sedan" : seats === 4 ? "suv" : "minibus"),
      notes: rideNotes(km),
    };
  }, [km, seats]);

  const caption = useMemo(() => {
    if (editing === "from") return "Search your fetch address, or drag the pin";
    if (!toAddress.trim()) return "Search your drop-off address";
    if (sameProvince && from) return `Both places are in ${from.province}`;
    if (fromAddress && toAddress) return `${fromAddress} → ${toAddress}`;
    return "South Africa · choose both addresses";
  }, [editing, from, fromAddress, sameProvince, toAddress]);

  async function applyCoordinate(role: "from" | "to", latitude: number, longitude: number, label?: string) {
    const city = nearestCity(latitude, longitude);
    const point = { latitude, longitude };
    const resolved = label ?? (await reverseGeocode(point).catch(() => null)) ?? `${city.name}, ${city.province}`;
    if (role === "from") {
      if (city.id === toId) {
        Alert.alert("Same area", "Pickup and drop-off must be in different provinces.");
        return;
      }
      setFromId(city.id);
      setFromCoord(point);
      setFromAddress(resolved);
      return;
    }
    if (city.id === fromId) {
      Alert.alert("Same area", "Pick a drop-off in another province.");
      return;
    }
    setToId(city.id);
    setToCoord(point);
    setToAddress(resolved);
  }

  async function selectPlace(role: "from" | "to", place: PlaceSuggestion) {
    const label = place.secondary ? `${place.label}, ${place.secondary}` : place.label;
    await applyCoordinate(role, place.latitude, place.longitude, label);
    setPicking(null);
    setEditing(role === "from" ? "to" : "from");
  }

  function swap() {
    Animated.timing(swapSpin, { toValue: 1, duration: 280, useNativeDriver: true }).start(() => swapSpin.setValue(0));
    if (!toId || !toCoord) return;
    const nextFromId = toId;
    const nextToId = fromId;
    const nextFromCoord = toCoord;
    const nextToCoord = fromCoord;
    const nextFromAddress = toAddress;
    const nextToAddress = fromAddress;
    setFromId(nextFromId);
    setToId(nextToId);
    setFromCoord(nextFromCoord);
    setToCoord(nextToCoord);
    setFromAddress(nextFromAddress);
    setToAddress(nextToAddress);
  }

  async function pickMyLocation() {
    setLocating(true);
    setEditing("from");
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        Alert.alert("Location needed", "Allow location so we can fill your fetch address.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      await applyCoordinate("from", position.coords.latitude, position.coords.longitude);
    } catch {
      Alert.alert("Location failed", "Could not read your position. Type your address instead.");
    } finally {
      setLocating(false);
    }
  }

  async function findDepartures() {
    if (resolving) return;
    const fromText = fromAddress.trim();
    const toText = toAddress.trim();
    if (fromText.length < 3 || toText.length < 3 || !toCoord) {
      Alert.alert("Addresses needed", "Choose both a From and To address.");
      return;
    }
    setResolving(true);
    try {
      const origin = fromCoord;
      const destination = toCoord;
      const originId = nearestCity(origin.latitude, origin.longitude).id;
      const destinationId = nearestCity(destination.latitude, destination.longitude).id;
      setFromId(originId);
      setToId(destinationId);

      const originCity = getCity(originId);
      const destinationCity = getCity(destinationId);
      if (!originCity || !destinationCity) return;
      if (originCity.province === destinationCity.province) {
        Alert.alert("Same province", "Swift only lists trips that cross a provincial border.");
        return;
      }

      const saved = await rememberRoute({
        fromAddress: fromText,
        toAddress: toText,
        fromId: originCity.id,
        toId: destinationCity.id,
        fromLat: origin.latitude,
        fromLng: origin.longitude,
        toLat: destination.latitude,
        toLng: destination.longitude,
      });
      setRecent(saved);

      navigation.navigate("Results", {
        fromId: originCity.id,
        toId: destinationCity.id,
        date,
        mode,
        seats,
        pickupAddress: fromText,
        dropoffAddress: toText,
        pickupLat: origin.latitude,
        pickupLng: origin.longitude,
        dropoffLat: destination.latitude,
        dropoffLng: destination.longitude,
      });
    } finally {
      setResolving(false);
    }
  }

  const canSearch =
    fromAddress.trim().length >= 3 && toAddress.trim().length >= 3 && Boolean(toCoord) && !resolving;
  const buttonLabel = resolving
    ? "Opening departures…"
    : !canSearch
      ? "Choose From and To addresses"
      : sameProvince
        ? "Pick another province"
        : "Find departures";

  return (
    <Paper
      footer={
        <Button
          label={buttonLabel}
          disabled={!canSearch || sameProvince}
          onPress={() => void findDepartures()}
        />
      }
    >
      <View style={styles.topRow}>
        <View style={styles.topCopy}>
          <Eyebrow>Live map · South Africa</Eyebrow>
          <Text style={styles.welcome}>{profile.name.split(" ")[0] || "Passenger"}</Text>
        </View>
        <PassengerAvatar
          name={profile.name}
          photoUri={profile.photoUri}
          size={48}
          onPress={() => tabNav?.navigate("Profile" as never)}
        />
      </View>
      <Text style={styles.title}>Where are you crossing to?</Text>
      <Text style={styles.lede}>
        Tap From or To to search an address. Suggestions appear as you type.
      </Text>

      <View style={styles.places}>
        <AddressField
          label="From"
          value={fromAddress}
          onPress={() => setPicking("from")}
          placeholder="Where should we fetch you?"
          reserveEnd
        />
        <View style={styles.gap} />
        <AddressField
          label="To"
          value={toAddress}
          onPress={() => setPicking("to")}
          placeholder="Where are you going?"
          reserveEnd
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Swap origin and destination"
          onPress={swap}
          style={[styles.swap, !toAddress.trim() && styles.swapOff]}
        >
          <Animated.View
            style={{
              transform: [
                {
                  rotate: swapSpin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] }),
                },
              ],
            }}
          >
            <Ionicons name="swap-vertical" size={18} color={colors.primaryText} />
          </Animated.View>
        </Pressable>
      </View>

      <AddressSearchSheet
        visible={picking !== null}
        title={picking === "to" ? "Drop-off" : "Pickup"}
        initialQuery={picking === "to" ? toAddress : fromAddress}
        near={picking === "to" ? toCoord ?? fromCoord : fromCoord}
        showCurrentLocation={picking === "from"}
        onClose={() => setPicking(null)}
        onSelect={(place) => {
          if (!picking) return;
          void selectPlace(picking, place);
        }}
      />

      <View style={styles.editRow}>
        <Pressable
          onPress={() => setEditing("from")}
          style={[styles.editChip, editing === "from" && styles.editChipOn]}
        >
          <Text style={[styles.editChipText, editing === "from" && styles.editChipTextOn]}>Edit pickup pin</Text>
        </Pressable>
        <Pressable
          onPress={() => setEditing("to")}
          style={[styles.editChip, editing === "to" && styles.editChipOn]}
        >
          <Text style={[styles.editChipText, editing === "to" && styles.editChipTextOn]}>Edit drop-off pin</Text>
        </Pressable>
        <Pressable onPress={() => void pickMyLocation()} style={[styles.editChip, styles.editChipAccent]}>
          <Text style={[styles.editChipText, styles.editChipTextAccent]}>{locating ? "Locating…" : "My location"}</Text>
        </Pressable>
      </View>
      <Text style={styles.editHint}>
        {editing === "from"
          ? "Pickup mode · drag the black dot or tap the map where you want to be fetched"
          : "Drop-off mode · drag the destination pin or tap the map"}
      </Text>

      {sameProvince && from ? (
        <Text style={styles.error}>Both places are in {from.province}. Drop-off must be in another province.</Text>
      ) : null}
      {km > 0 && estimate ? (
        <RiseIn>
          <View style={styles.estimate}>
            <Text style={[styles.distance, styles.estimateDistance]}>
              About {formatKm(km)} · {formatDuration(durationMinutes(km))} on the road
            </Text>
            <View style={styles.estimateRow}>
              <View style={styles.estimateCol}>
                <Text style={styles.estimateLabel}>Shared</Text>
                <Text style={styles.estimatePrice}>{money(estimate.shared)}</Text>
                <Text style={styles.estimateHint}>{seats === 1 ? "one seat" : `${seats} seats`}</Text>
              </View>
              <View style={styles.estimateCol}>
                <Text style={styles.estimateLabel}>Private</Text>
                <Text style={styles.estimatePrice}>{money(estimate.privateFare)}</Text>
                <Text style={styles.estimateHint}>whole car</Text>
              </View>
            </View>
            <Text style={styles.estimateNote}>{estimate.notes.stops}</Text>
            <Text style={styles.estimateNote}>{estimate.notes.luggage}</Text>
          </View>
        </RiseIn>
      ) : null}

      {from ? (
        <View style={styles.map}>
          <RouteMap
            from={from}
            to={to}
            fromCoordinate={fromCoord}
            toCoordinate={toCoord}
            fromLabel={fromAddress || null}
            toLabel={toAddress || null}
            height={300}
            caption={caption}
            movable
            editable
            editing={editing}
            showUserLocation
            onPickCoordinate={(point) => void applyCoordinate(editing, point.latitude, point.longitude)}
            onDragEnd={(role, point) => void applyCoordinate(role, point.latitude, point.longitude)}
          />
        </View>
      ) : null}

      <Text style={styles.section}>Travel day</Text>
      <DateStrip value={date} onChange={setDate} />
      <Text style={styles.dateCaption}>{date === todayIso() ? "Today" : formatDateLong(date)}</Text>

      <Text style={styles.section}>How you ride</Text>
      <ChoiceRow
        value={mode}
        onChange={setMode}
        options={[
          { id: "shared", label: "Shared seat", hint: "Pay per person" },
          { id: "private", label: "Private car", hint: "Hire the vehicle" },
        ]}
      />

      <View style={styles.stepGap} />
      <Stepper
        label="Party size"
        hint={mode === "shared" ? "You pay for each seat." : "Only cars that fit this party are shown."}
        value={seats}
        min={1}
        max={6}
        onChange={setSeats}
      />

      {recent.length > 0 ? (
        <>
          <Text style={styles.section}>Recent crossings</Text>
          {recent.map((route) => (
            <Pressable
              key={`${route.fromAddress}-${route.toAddress}`}
              onPress={() => {
                void applyCoordinate("from", route.fromLat, route.fromLng, route.fromAddress);
                void applyCoordinate("to", route.toLat, route.toLng, route.toAddress);
              }}
              style={styles.corridor}
            >
              <Text style={styles.corridorRoute} numberOfLines={1}>
                {route.fromAddress}
              </Text>
              <Text style={styles.corridorMeta} numberOfLines={1}>
                to {route.toAddress}
              </Text>
            </Pressable>
          ))}
        </>
      ) : null}

      <Text style={styles.section}>Corridors people run</Text>
      {corridors.map((corridor) => {
        const origin = getCity(corridor.fromId);
        const destination = getCity(corridor.toId);
        if (!origin || !destination) return null;
        return (
          <Pressable
            key={`${corridor.fromId}-${corridor.toId}`}
            onPress={() => {
              void applyCoordinate("from", origin.lat, origin.lng, `${origin.name}, ${origin.province}`);
              void applyCoordinate("to", destination.lat, destination.lng, `${destination.name}, ${destination.province}`);
            }}
            style={styles.corridor}
          >
            <Text style={styles.corridorRoute}>
              {origin.name} to {destination.name}
            </Text>
            <Text style={styles.corridorMeta}>
              {origin.province} to {destination.province} · {formatKm(roadKm(origin, destination))}
            </Text>
            <Text style={styles.corridorBlurb}>{corridor.blurb}</Text>
          </Pressable>
        );
      })}
    </Paper>
  );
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
  lede: {
    color: colors.mute,
    fontSize: 15,
    lineHeight: 22,
    marginTop: 8,
    marginBottom: 18,
  },
  places: {
    position: "relative",
  },
  gap: {
    height: 8,
  },
  swap: {
    position: "absolute",
    right: 14,
    top: "50%",
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  swapOff: {
    opacity: 0.35,
  },
  editRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 12,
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
    marginTop: 8,
    color: colors.mute,
    fontSize: 13,
    lineHeight: 18,
  },
  error: {
    color: colors.clay,
    marginTop: 12,
    fontSize: 14,
    lineHeight: 20,
  },
  distance: {
    color: colors.inkSoft,
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
  },
  estimateDistance: {
    color: colors.paper,
  },
  estimate: {
    marginTop: 14,
    backgroundColor: colors.ink,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  estimateRow: {
    flexDirection: "row",
    gap: 16,
  },
  estimateCol: {
    flex: 1,
  },
  estimateLabel: {
    color: colors.paperMute,
    fontSize: 12,
    letterSpacing: 0.4,
  },
  estimatePrice: {
    color: colors.primaryText,
    fontFamily: fonts.bodySemi,
    fontSize: 24,
    marginTop: 2,
  },
  estimateHint: {
    color: colors.paperMute,
    fontSize: 12,
    marginTop: 2,
  },
  estimateNote: {
    color: colors.paper,
    fontSize: 13,
    lineHeight: 18,
  },
  map: {
    marginTop: 14,
    borderRadius: 16,
    overflow: "hidden",
  },
  section: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    marginTop: 22,
    marginBottom: 10,
  },
  dateCaption: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 8,
  },
  stepGap: {
    height: 10,
  },
  corridor: {
    backgroundColor: colors.card,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 8,
  },
  corridorRoute: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
  },
  corridorMeta: {
    color: colors.inkSoft,
    fontSize: 13,
    marginTop: 3,
  },
  corridorBlurb: {
    fontFamily: fonts.bodyMedium,
    color: colors.mute,
    fontSize: 14,
    marginTop: 4,
  },
});
