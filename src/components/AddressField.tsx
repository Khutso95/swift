import { Pressable, StyleSheet, View } from "react-native";
import { colors, fonts, radius, space } from "../theme";
import { Text } from "./Text";

/** Uber-style collapsed address row — tap to open the search sheet. */
export function AddressField({
  label,
  value,
  placeholder,
  onPress,
  reserveEnd = false,
}: {
  label: string;
  value: string;
  placeholder: string;
  onPress: () => void;
  reserveEnd?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.field, reserveEnd && styles.reserveEnd, pressed && styles.pressed]}
    >
      <View style={styles.rail}>
        <View style={[styles.dot, label === "To" && styles.dotOpen]} />
        {label === "From" ? <View style={styles.connector} /> : null}
      </View>
      <View style={styles.copy}>
        <Text style={styles.label}>{label}</Text>
        {value.trim() ? (
          <Text style={styles.value} numberOfLines={2}>
            {value}
          </Text>
        ) : (
          <Text style={styles.placeholder}>{placeholder}</Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  field: {
    backgroundColor: colors.paperDeep,
    borderRadius: radius.md,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    minHeight: 76,
    flexDirection: "row",
    gap: space[3],
  },
  reserveEnd: {
    paddingRight: 58,
  },
  pressed: {
    backgroundColor: colors.line,
  },
  rail: {
    width: 12,
    alignItems: "center",
    paddingTop: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.ink,
  },
  dotOpen: {
    backgroundColor: "transparent",
    borderWidth: 2,
    borderColor: colors.ink,
  },
  connector: {
    width: 2,
    flex: 1,
    backgroundColor: colors.line,
    marginTop: 4,
    marginBottom: -18,
  },
  copy: {
    flex: 1,
    justifyContent: "center",
  },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
    color: colors.mute,
  },
  value: {
    marginTop: 2,
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    lineHeight: 22,
    color: colors.ink,
  },
  placeholder: {
    marginTop: 4,
    color: colors.mute,
    fontSize: 16,
  },
});
