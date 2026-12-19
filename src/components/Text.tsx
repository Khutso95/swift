import { Text as NativeText, StyleSheet, type TextProps } from "react-native";
import { colors, fonts } from "../theme";

export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[styles.base, style]} />;
}

export function Eyebrow({ children, light = false }: { children: string; light?: boolean }) {
  return <Text style={[styles.eyebrow, light && styles.eyebrowLight]}>{children}</Text>;
}

const styles = StyleSheet.create({
  base: {
    fontFamily: fonts.body,
    color: colors.ink,
    fontSize: 16,
  },
  eyebrow: {
    fontFamily: fonts.bodySemi,
    color: colors.mute,
    fontSize: 12,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  eyebrowLight: {
    color: colors.paperMute,
  },
});
