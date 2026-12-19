import { StyleSheet, View } from "react-native";
import { statusLabel, type VisibleStatus } from "../lib/format";
import { colors, fonts } from "../theme";
import { Text } from "./Text";

const tones: Record<VisibleStatus, { background: string; color: string }> = {
  confirmed: { background: colors.pineSoft, color: colors.pine },
  enroute: { background: colors.paperDeep, color: colors.ink },
  completed: { background: colors.paperDeep, color: colors.inkSoft },
  cancelled: { background: colors.claySoft, color: colors.clay },
};

export function StatusPill({ status }: { status: VisibleStatus }) {
  const tone = tones[status];
  return (
    <View style={[styles.pill, { backgroundColor: tone.background }]}>
      <Text style={[styles.label, { color: tone.color }]}>{statusLabel(status)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 12,
  },
});
