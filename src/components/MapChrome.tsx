import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { colors, fonts, radius, shadow } from "../theme";
import { Text } from "./Text";

export function MapChrome({
  height = 230,
  framed = true,
  bleed = false,
  caption,
  captionInset = 0,
  children,
}: {
  height?: number;
  framed?: boolean;
  bleed?: boolean;
  caption?: string;
  captionInset?: number;
  children: ReactNode;
}) {
  return (
    <View style={[styles.shell, framed && !bleed && styles.framed, bleed && styles.bleed, { height }]}>
      <View style={styles.fill}>{children}</View>
      {caption ? (
        <View pointerEvents="none" style={[styles.plaque, shadow.card, { top: captionInset + 12 }]}>
          <Text style={styles.plaqueText} numberOfLines={2}>
            {caption}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    backgroundColor: "#DDE2E3",
    overflow: "hidden",
  },
  framed: {
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
  bleed: {
    borderRadius: 0,
    borderWidth: 0,
  },
  fill: {
    flex: 1,
  },
  plaque: {
    position: "absolute",
    left: 20,
    right: 20,
    backgroundColor: "#FFFFFF",
    borderRadius: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
    ...shadow.card,
  },
  plaqueText: {
    fontFamily: fonts.bodyMedium,
    color: colors.ink,
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center",
  },
});
