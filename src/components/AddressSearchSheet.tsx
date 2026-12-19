import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { LatLng } from "./mapGeometry";
import { catalogSuggestions, searchPlaces, type PlaceSuggestion } from "../lib/placesSearch";
import { colors, fonts, radius, space } from "../theme";
import { Text } from "./Text";

function AddressSearchBody({
  title,
  initialQuery,
  near,
  showCurrentLocation,
  onClose,
  onSelect,
}: {
  title: string;
  initialQuery: string;
  near?: LatLng | null;
  showCurrentLocation: boolean;
  onClose: () => void;
  onSelect: (place: PlaceSuggestion) => void;
}) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState(initialQuery);
  const [remote, setRemote] = useState<PlaceSuggestion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const catalog = useMemo(() => catalogSuggestions(query), [query]);
  const results = remote ?? catalog;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return;
    let alive = true;
    const timer = setTimeout(() => {
      setLoading(true);
      void searchPlaces(q, near)
        .then((rows) => {
          if (!alive) return;
          setRemote(rows);
          setError(null);
        })
        .catch(() => {
          if (!alive) return;
          setRemote(null);
          setError("Live search is slow — showing Swift cities. Keep typing a street.");
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 320);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [near, query]);

  async function pickCurrentLocation() {
    setLocating(true);
    setError(null);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (!permission.granted) {
        setError("Allow location to use your current position.");
        return;
      }
      const position = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
      const point = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      };
      const places = await Location.reverseGeocodeAsync(point);
      const place = places[0];
      const street = place
        ? [place.streetNumber, place.street].filter(Boolean).join(" ").trim()
        : "";
      const label = street || place?.name || place?.city || "Current location";
      const secondary = [place?.district || place?.subregion || place?.city, place?.region]
        .filter(Boolean)
        .join(", ");
      onSelect({
        id: "current-location",
        label,
        secondary: secondary || undefined,
        latitude: point.latitude,
        longitude: point.longitude,
        source: "location",
      });
    } catch {
      setError("Could not read your location.");
    } finally {
      setLocating(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: Math.max(insets.top, 12) }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.header}>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10} style={styles.back}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles.title}>{title}</Text>
        <View style={styles.back} />
      </View>

      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.mute} />
        <TextInput
          value={query}
          onChangeText={(text) => {
            setQuery(text);
            setRemote(null);
            setError(null);
          }}
          placeholder="Search street, suburb, city, or province"
          placeholderTextColor={colors.mute}
          autoCorrect={false}
          autoCapitalize="words"
          returnKeyType="search"
          autoFocus
          style={styles.input}
        />
        {query.length > 0 ? (
          <Pressable
            onPress={() => {
              setQuery("");
              setRemote(null);
              setError(null);
            }}
            hitSlop={8}
          >
            <Ionicons name="close-circle" size={18} color={colors.mute} />
          </Pressable>
        ) : null}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
      >
        {showCurrentLocation ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void pickCurrentLocation()}
            style={styles.row}
            disabled={locating}
          >
            <View style={styles.iconWrap}>
              <Ionicons name="locate" size={18} color={colors.focus} />
            </View>
            <View style={styles.copy}>
              <Text style={styles.primary}>{locating ? "Finding you…" : "Use current location"}</Text>
              <Text style={styles.secondary}>Start from where I am now</Text>
            </View>
          </Pressable>
        ) : null}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.ink} />
            <Text style={styles.loadingText}>Searching South Africa…</Text>
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {!loading && results.length === 0 && query.trim().length >= 2 ? (
          <Text style={styles.empty}>No places match that yet. Try a street, suburb, city, or province.</Text>
        ) : null}

        {results.map((item) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            onPress={() => onSelect(item)}
            style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          >
            <View style={styles.iconWrap}>
              <Ionicons
                name={
                  item.kind === "province"
                    ? "map-outline"
                    : item.source === "catalog"
                      ? "business-outline"
                      : "location-outline"
                }
                size={18}
                color={colors.ink}
              />
            </View>
            <View style={styles.copy}>
              <Text style={styles.primary} numberOfLines={1}>
                {item.label}
              </Text>
              {item.secondary ? (
                <Text style={styles.secondary} numberOfLines={2}>
                  {item.secondary}
                </Text>
              ) : null}
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function AddressSearchSheet({
  visible,
  title,
  initialQuery = "",
  near,
  showCurrentLocation = false,
  onClose,
  onSelect,
}: {
  visible: boolean;
  title: string;
  initialQuery?: string;
  near?: LatLng | null;
  showCurrentLocation?: boolean;
  onClose: () => void;
  onSelect: (place: PlaceSuggestion) => void;
}) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      {visible ? (
        <AddressSearchBody
          key={`${title}:${initialQuery}`}
          title={title}
          initialQuery={initialQuery}
          near={near}
          showCurrentLocation={showCurrentLocation}
          onClose={onClose}
          onSelect={onSelect}
        />
      ) : null}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.card,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: space[3],
    marginBottom: space[3],
  },
  back: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: fonts.bodySemi,
    fontSize: 17,
  },
  searchBox: {
    marginHorizontal: space[5],
    marginBottom: space[3],
    backgroundColor: colors.paperDeep,
    borderRadius: radius.md,
    minHeight: 48,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
    paddingVertical: 12,
  },
  list: {
    paddingHorizontal: space[5],
  },
  row: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowPressed: {
    backgroundColor: colors.paper,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.paperDeep,
    alignItems: "center",
    justifyContent: "center",
  },
  copy: {
    flex: 1,
    justifyContent: "center",
  },
  primary: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    color: colors.ink,
  },
  secondary: {
    marginTop: 2,
    fontSize: 13,
    lineHeight: 18,
    color: colors.mute,
  },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 16,
  },
  loadingText: {
    color: colors.mute,
    fontSize: 14,
  },
  empty: {
    color: colors.mute,
    fontSize: 14,
    lineHeight: 20,
    paddingVertical: 16,
  },
  error: {
    color: colors.clay,
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 8,
  },
});
