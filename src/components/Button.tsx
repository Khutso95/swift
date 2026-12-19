import { Pressable, StyleSheet } from "react-native";
import { tap } from "../lib/haptics";
import { colors, fonts, radius } from "../theme";
import { Text } from "./Text";

type Tone = "ink" | "amber" | "ghost" | "danger";

export function Button({
  label,
  onPress,
  disabled = false,
  tone = "ink",
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: Tone;
}) {
  const palette = {
    ink: { background: colors.primary, text: colors.primaryText, border: colors.primary },
    amber: { background: colors.primary, text: colors.primaryText, border: colors.primary },
    ghost: { background: colors.card, text: colors.ink, border: colors.line },
    danger: { background: colors.claySoft, text: colors.clay, border: colors.claySoft },
  }[tone];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        tap("light");
        onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: palette.background,
          borderColor: palette.border,
          opacity: disabled ? 0.35 : pressed ? 0.88 : 1,
          transform: [{ scale: pressed && !disabled ? 0.985 : 1 }],
        },
      ]}
    >
      <Text style={[styles.label, { color: palette.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: radius.md,
    borderWidth: 1,
    minHeight: 52,
    paddingHorizontal: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    letterSpacing: 0.2,
  },
});
