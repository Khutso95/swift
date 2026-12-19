import { StyleSheet, View } from "react-native";
import { hash } from "../lib/hash";
import { fonts } from "../theme";
import { Text } from "./Text";

const tones = ["#1E3A2F", "#6E3B2E", "#3E4624", "#243044", "#5A3E22", "#1F3D44"];

export function Avatar({ name, size = 44 }: { name: string; size?: number }) {
  const letters = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const background = tones[hash(name) % tones.length];
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: background }]}>
      <Text style={[styles.letters, { fontSize: size * 0.34 }]}>{letters}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: "center",
    justifyContent: "center",
  },
  letters: {
    fontFamily: fonts.bodySemi,
    color: "#F3EFE6",
  },
});
