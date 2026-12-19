import { Image, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, fonts } from "../theme";
import { Text } from "./Text";

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SW";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function PassengerAvatar({
  name,
  photoUri,
  size = 40,
  onPress,
  style,
  showRing = false,
}: {
  name: string;
  photoUri?: string | null;
  size?: number;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  showRing?: boolean;
}) {
  const radius = size / 2;
  const fontSize = Math.max(11, Math.round(size * 0.32));
  const body = photoUri ? (
    <Image source={{ uri: photoUri }} style={{ width: size, height: size, borderRadius: radius }} />
  ) : (
    <View style={[styles.fallback, { width: size, height: size, borderRadius: radius }]}>
      <Text style={[styles.initials, { fontSize }]}>{initials(name)}</Text>
    </View>
  );

  const framed = (
    <View
      style={[
        styles.frame,
        showRing && styles.ring,
        { width: size, height: size, borderRadius: radius },
        style,
      ]}
    >
      {body}
    </View>
  );

  if (!onPress) return framed;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Passenger profile photo" onPress={onPress}>
      {framed}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: "hidden",
    backgroundColor: colors.ink,
  },
  ring: {
    borderWidth: 2,
    borderColor: colors.card,
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.ink,
  },
  initials: {
    color: colors.primaryText,
    fontFamily: fonts.bodySemi,
    letterSpacing: 0.4,
  },
});
