import Ionicons from "@expo/vector-icons/Ionicons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { StyleSheet, View } from "react-native";
import { PassengerAvatar } from "../components/PassengerAvatar";
import { useApp } from "../context/AppContext";
import { CheckoutScreen } from "../screens/CheckoutScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { MyTripsScreen } from "../screens/MyTripsScreen";
import { ProfileScreen } from "../screens/ProfileScreen";
import { ResultsScreen } from "../screens/ResultsScreen";
import { SearchScreen } from "../screens/SearchScreen";
import { SignUpScreen } from "../screens/SignUpScreen";
import { TripDetailScreen } from "../screens/TripDetailScreen";
import { TripStatusScreen } from "../screens/TripStatusScreen";
import { VerifyScreen } from "../screens/VerifyScreen";
import { WelcomeScreen } from "../screens/WelcomeScreen";
import { colors, fonts } from "../theme";
import type { RootStackParamList } from "./types";

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tabs = createBottomTabNavigator();

const tabOptions = {
  headerShown: false,
  tabBarActiveTintColor: colors.ink,
  tabBarInactiveTintColor: colors.mute,
  tabBarHideOnKeyboard: true,
  tabBarStyle: {
    backgroundColor: colors.card,
    borderTopColor: colors.line,
    borderTopWidth: StyleSheet.hairlineWidth,
    height: 60,
    paddingTop: 4,
  },
  tabBarLabelStyle: {
    fontFamily: fonts.bodyMedium,
    fontSize: 11,
  },
};

const styles = StyleSheet.create({
  tabAvatar: {
    opacity: 0.72,
  },
  tabAvatarOn: {
    opacity: 1,
  },
});

function PassengerTabs() {
  const { profile } = useApp();
  return (
    <Tabs.Navigator screenOptions={tabOptions}>
      <Tabs.Screen
        name="Search"
        component={SearchScreen}
        options={{
          tabBarLabel: "Search",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "compass" : "compass-outline"} color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="Trips"
        component={MyTripsScreen}
        options={{
          tabBarLabel: "Bookings",
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? "ticket" : "ticket-outline"} color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: "Profile",
          tabBarIcon: ({ focused }) => (
            <View style={[styles.tabAvatar, focused && styles.tabAvatarOn]}>
              <PassengerAvatar name={profile.name} photoUri={profile.photoUri} size={26} showRing={focused} />
            </View>
          ),
        }}
      />
    </Tabs.Navigator>
  );
}

export function RootNavigator() {
  const { session, verified } = useApp();
  const unlocked = Boolean(session && verified);

  return (
    <Stack.Navigator
      key={unlocked ? "app" : session ? "verify" : "gate"}
      initialRouteName={unlocked ? "Main" : session ? "Verify" : "Welcome"}
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.paper } }}
    >
      {unlocked ? (
        <>
          <Stack.Screen name="Main" component={PassengerTabs} />
          <Stack.Screen name="Results" component={ResultsScreen} />
          <Stack.Screen name="TripDetail" component={TripDetailScreen} />
          <Stack.Screen name="Checkout" component={CheckoutScreen} />
          <Stack.Screen name="TripStatus" component={TripStatusScreen} />
        </>
      ) : session ? (
        <Stack.Screen name="Verify" component={VerifyScreen} />
      ) : (
        <>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="SignUp" component={SignUpScreen} />
          <Stack.Screen name="Verify" component={VerifyScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
