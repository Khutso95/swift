import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

export function tap(kind: "light" | "medium" | "success" = "light") {
  if (Platform.OS === "web") return;
  const action =
    kind === "success"
      ? Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      : Haptics.impactAsync(
          kind === "medium" ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light,
        );
  action.catch(() => undefined);
}
