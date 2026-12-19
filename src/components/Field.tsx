import { StyleSheet, TextInput, type TextInputProps, View } from "react-native";
import { colors, fonts, radius, space } from "../theme";
import { Text } from "./Text";

export function Field({
  label,
  error,
  ...props
}: TextInputProps & {
  label: string;
  error?: string | null;
}) {
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...props}
        placeholderTextColor={colors.mute}
        style={[styles.input, props.style, error ? styles.inputError : null]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginBottom: space[4],
  },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 14,
    color: colors.ink,
    marginBottom: space[2],
  },
  input: {
    backgroundColor: colors.paperDeep,
    borderRadius: radius.md,
    borderWidth: 0,
    paddingHorizontal: space[4],
    paddingVertical: 14,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
  },
  inputError: {
    borderWidth: 1,
    borderColor: colors.clay,
  },
  error: {
    color: colors.clay,
    fontSize: 13,
    marginTop: space[2],
  },
});
