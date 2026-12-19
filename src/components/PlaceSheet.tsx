import Ionicons from "@expo/vector-icons/Ionicons";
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
import { getCity, groupedCities, nearestCity } from "../data/places";
import { catalogSuggestions, searchPlaces, type PlaceSuggestion } from "../lib/placesSearch";
import { colors, fonts, radius, space } from "../theme";
import { Text } from "./Text";

export function PlaceSheet({
  visible,
  title,
  selectedId,
  onClose,
  onSelect,
}: {
  visible: boolean;
  title: string;
  selectedId?: string | null;
  onClose: () => void;
  onSelect: (id: string) => void;
}) {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<PlaceSuggestion[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setQuery("");
      setRemote(null);
      setError(null);
      setLoading(false);
    }
  }, [visible]);

  const catalog = useMemo(() => catalogSuggestions(query), [query]);
  const groups = useMemo(() => groupedCities(query), [query]);
  const live = remote ?? (query.trim().length >= 2 ? catalog : []);
  const showBrowse = query.trim().length < 2;

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setRemote(null);
      setLoading(false);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      setLoading(true);
      void searchPlaces(q)
        .then((rows) => {
          if (!alive) return;
          setRemote(rows);
          setError(null);
        })
        .catch(() => {
          if (!alive) return;
          setRemote(null);
          setError("Live search is slow — showing catalog cities. Keep typing.");
        })
        .finally(() => {
          if (alive) setLoading(false);
        });
    }, 320);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [query]);

  function pickSuggestion(place: PlaceSuggestion) {
    const city = nearestCity(place.latitude, place.longitude);
    onSelect(city.id);
    onClose();
  }

  const selected = selectedId ? getCity(selectedId) : undefined;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close city list" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.grabber} />
          <View style={styles.heading}>
            <Text style={styles.title}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={10}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <Text style={styles.lede}>Search any real South African city, suburb, or province.</Text>
          <TextInput
            value={query}
            onChangeText={(text) => {
              setQuery(text);
              setRemote(null);
              setError(null);
            }}
            placeholder="Search a city, suburb, or province"
            placeholderTextColor={colors.mute}
            autoCorrect={false}
            autoCapitalize="words"
            style={styles.input}
          />

          {selected ? (
            <Text style={styles.selectedHint}>
              Current home hub: {selected.name}, {selected.province}
            </Text>
          ) : null}

          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.list}
          >
            {loading ? (
              <View style={styles.loading}>
                <ActivityIndicator color={colors.ink} />
                <Text style={styles.loadingText}>Searching real places…</Text>
              </View>
            ) : null}

            {error ? <Text style={styles.error}>{error}</Text> : null}

            {showBrowse ? (
              groups.length === 0 ? (
                <Text style={styles.empty}>No city matches that.</Text>
              ) : (
                groups.map((group) => (
                  <View key={group.province} style={styles.group}>
                    <Text style={styles.province}>{group.province}</Text>
                    {group.cities.map((city) => {
                      const isOn = city.id === selectedId;
                      return (
                        <Pressable
                          key={city.id}
                          accessibilityRole="button"
                          onPress={() => {
                            onSelect(city.id);
                            onClose();
                          }}
                          style={[styles.row, isOn && styles.rowOn]}
                        >
                          <View style={styles.copy}>
                            <Text style={styles.city}>{city.name}</Text>
                            {city.aka ? <Text style={styles.aka}>{city.aka}</Text> : null}
                          </View>
                          {isOn ? <Ionicons name="checkmark" size={18} color={colors.ink} /> : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ))
              )
            ) : (
              <>
                {!loading && live.length === 0 ? (
                  <Text style={styles.empty}>No places match that yet. Try another suburb or city name.</Text>
                ) : null}
                {live.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => pickSuggestion(item)}
                    style={({ pressed }) => [styles.liveRow, pressed && styles.rowPressed]}
                  >
                    <View style={styles.iconWrap}>
                      <Ionicons
                        name={item.kind === "province" ? "map-outline" : item.source === "catalog" ? "business-outline" : "location-outline"}
                        size={18}
                        color={colors.ink}
                      />
                    </View>
                    <View style={styles.copy}>
                      <Text style={styles.city} numberOfLines={1}>
                        {item.label}
                      </Text>
                      {item.secondary ? (
                        <Text style={styles.aka} numberOfLines={2}>
                          {item.secondary}
                        </Text>
                      ) : null}
                      <Text style={styles.snap}>
                        Uses nearest Swift hub: {nearestCity(item.latitude, item.longitude).name}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(18, 22, 16, 0.46)",
  },
  sheet: {
    height: "86%",
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  grabber: {
    alignSelf: "center",
    width: 42,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    marginBottom: 12,
  },
  heading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  title: {
    fontFamily: fonts.bodySemi,
    fontSize: 18,
  },
  lede: {
    color: colors.mute,
    fontSize: 13,
    marginBottom: 10,
  },
  input: {
    backgroundColor: colors.paperDeep,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
    marginBottom: 8,
  },
  selectedHint: {
    color: colors.inkSoft,
    fontSize: 13,
    marginBottom: 8,
  },
  list: {
    paddingBottom: space[6],
  },
  group: {
    marginBottom: 14,
  },
  province: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.mute,
    marginBottom: 6,
    marginTop: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
  },
  rowOn: {
    backgroundColor: colors.paperDeep,
    marginHorizontal: -8,
    paddingHorizontal: 8,
    borderRadius: radius.md,
  },
  liveRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 12,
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
  },
  city: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
  },
  aka: {
    marginTop: 2,
    color: colors.mute,
    fontSize: 13,
  },
  snap: {
    marginTop: 4,
    color: colors.inkSoft,
    fontSize: 12,
  },
  loading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 14,
  },
  loadingText: {
    color: colors.mute,
    fontSize: 14,
  },
  empty: {
    color: colors.mute,
    fontSize: 14,
    paddingVertical: 16,
  },
  error: {
    color: colors.clay,
    fontSize: 13,
    marginBottom: 8,
  },
});
