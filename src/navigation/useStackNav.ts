import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { RootStackParamList } from "./types";

/** Tab screens sit under the root stack, so stack routes open on the parent. */
export function useStackNav() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  return navigation.getParent<NativeStackNavigationProp<RootStackParamList>>() ?? navigation;
}
