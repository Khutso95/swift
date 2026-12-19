import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { colors, fonts, radius, space } from "../theme";
import { Text } from "./Text";

export function Ticket({
  modeLabel,
  from,
  to,
  fromProvince,
  toProvince,
  depart,
  arrive,
  meta,
  footer,
}: {
  modeLabel: string;
  from: string;
  to: string;
  fromProvince: string;
  toProvince: string;
  depart: string;
  arrive: string;
  meta: string;
  footer?: ReactNode;
}) {
  return (
    <View style={styles.ticket}>
      <View style={styles.top}>
        <Text style={styles.mark}>SWIFT</Text>
        <Text style={styles.mode}>{modeLabel}</Text>
      </View>
      <Text style={styles.province}>{fromProvince}</Text>
      <View style={styles.line}>
        <Text style={styles.city} numberOfLines={1}>
          {from}
        </Text>
        <Text style={styles.clock}>{depart}</Text>
      </View>
      <View style={styles.track}>
        <View style={styles.dot} />
        <View style={styles.rule} />
        <View style={styles.dotOpen} />
      </View>
      <Text style={styles.meta}>{meta}</Text>
      <Text style={[styles.province, styles.provinceSecond]}>{toProvince}</Text>
      <View style={styles.line}>
        <Text style={styles.city} numberOfLines={1}>
          {to}
        </Text>
        <Text style={styles.clock}>{arrive}</Text>
      </View>
      {footer ? (
        <>
          <View style={styles.dash} />
          {footer}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ticket: {
    backgroundColor: colors.night,
    borderRadius: radius.lg,
    padding: space[4],
  },
  top: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: space[4],
  },
  mark: {
    fontFamily: fonts.bodySemi,
    color: colors.ink,
    letterSpacing: 2,
    fontSize: 12,
  },
  mode: {
    color: colors.paperMute,
    fontSize: 13,
  },
  province: {
    fontFamily: fonts.bodySemi,
    color: colors.paperMute,
    fontSize: 11,
    letterSpacing: 0.8,
    textTransform: "uppercase",
  },
  provinceSecond: {
    marginTop: 4,
  },
  line: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 12,
    marginTop: 2,
  },
  city: {
    flex: 1,
    fontFamily: fonts.bodySemi,
    color: colors.ink,
    fontSize: 24,
    lineHeight: 28,
  },
  clock: {
    fontFamily: fonts.bodySemi,
    color: colors.ink,
    fontSize: 15,
    marginBottom: 3,
  },
  track: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 10,
    gap: 8,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.ink,
  },
  dotOpen: {
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: colors.ink,
  },
  rule: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.line,
  },
  meta: {
    color: colors.paperMute,
    fontFamily: fonts.bodyMedium,
    fontSize: 13,
    marginBottom: 10,
  },
  dash: {
    marginTop: 16,
    marginBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
});
