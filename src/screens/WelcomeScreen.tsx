import { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { Text } from "../components/Text";
import { useApp } from "../context/AppContext";
import { tap } from "../lib/haptics";
import type { RootStackParamList } from "../navigation/types";
import { colors, fonts, radius, space } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

const features = [
  { index: "01", label: "Seat" },
  { index: "02", label: "Private car" },
  { index: "03", label: "ID check" },
  { index: "04", label: "Provinces" },
];

export function WelcomeScreen({ navigation }: Props) {
  const { width } = useWindowDimensions();
  const wide = width >= 860;

  if (wide) return <Landing navigation={navigation} />;
  return <PhoneWelcome navigation={navigation} fill />;
}

function Landing({ navigation }: { navigation: Props["navigation"] }) {
  const [panel, setPanel] = useState<"login" | "signup">("login");

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.pageContent} showsVerticalScrollIndicator={false}>
      <StatusBar style="light" />
      <View style={styles.stage}>
        <View style={styles.pair}>
          <PhoneWelcome
            navigation={navigation}
            onSignUp={() => setPanel("signup")}
            onLogIn={() => setPanel("login")}
          />
          <View style={styles.panel}>
            {panel === "login" ? (
              <LoginPanel
                onBack={() => undefined}
                onCreate={() => setPanel("signup")}
                onDone={(needsVerification) => {
                  if (needsVerification) navigation.replace("Verify");
                }}
              />
            ) : (
              <SignUpPanel
                onBack={() => setPanel("login")}
                onLogin={() => setPanel("login")}
                onDone={() => navigation.replace("Verify")}
              />
            )}
          </View>
        </View>
      </View>

      <View style={styles.chapter}>
        <Text style={styles.chapterIndex}>01</Text>
        <Text style={styles.chapterTitle}>Swift</Text>
        <Text style={styles.chapterBody}>
          Riders book a seat or a private car between provinces. Drivers post the corridor and fill the seats. Each person is checked with an ID and a live face scan before they ride.
        </Text>
      </View>
    </ScrollView>
  );
}

function PhoneWelcome({
  navigation,
  fill = false,
  onSignUp,
  onLogIn,
}: {
  navigation: Props["navigation"];
  fill?: boolean;
  onSignUp?: () => void;
  onLogIn?: () => void;
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.phone, fill && styles.phoneFill]}>
      <StatusBar style="light" />
      <View style={styles.orbLarge} pointerEvents="none" />
      <View style={styles.orbSmall} pointerEvents="none" />
      <ScrollView
        contentContainerStyle={[
          styles.phoneScroll,
          fill && { paddingTop: insets.top + 20, paddingBottom: Math.max(insets.bottom, 16) },
        ]}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <Text style={styles.brand}>Swift</Text>
        <Text style={styles.headline}>Every seat.{"\n"}Every province.</Text>

        <View style={styles.live}>
          <Text style={styles.liveLabel}>Johannesburg → Cape Town</Text>
          <Text style={styles.liveValue}>06:00</Text>
          <Text style={styles.liveMeta}>4 seats left · shared</Text>
        </View>

        <View style={styles.features}>
          {features.map((item) => (
            <View key={item.label} style={styles.feature}>
              <Text style={styles.featureIndex}>{item.index}</Text>
              <Text style={styles.featureLabel}>{item.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tap("medium");
              if (onSignUp) onSignUp();
              else navigation.navigate("SignUp");
            }}
            style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
          >
            <Text style={styles.primaryTitle}>Sign up</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tap("light");
              if (onLogIn) onLogIn();
              else navigation.navigate("Login");
            }}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          >
            <Text style={styles.secondaryTitle}>Log in</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

export function LoginPanel({
  onBack,
  onCreate,
  onDone,
}: {
  onBack: () => void;
  onCreate: () => void;
  onDone: (needsVerification: boolean) => void;
}) {
  const { signIn } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const result = await signIn({ email, password });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      tap("success");
      onDone(result.needsVerification);
    } catch {
      setError("Could not sign in. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
        <Text style={styles.backLabel}>Back</Text>
      </Pressable>
      <Text style={styles.panelTitle}>Log in</Text>
      <Text style={styles.panelLede}>Welcome back. Next step is ID and face verification if this account is new on this phone.</Text>
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder="you@email.com"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="password"
        placeholder="Your password"
      />
      {error ? <Text style={styles.formError}>{error}</Text> : null}
      <Button label={busy ? "Signing in…" : "Log in"} disabled={busy} onPress={() => void submit()} />
      <Pressable accessibilityRole="button" onPress={onCreate} style={styles.switch}>
        <Text style={styles.switchText}>
          New here? <Text style={styles.switchStrong}>Create an account</Text>
        </Text>
      </Pressable>
    </View>
  );
}

export function SignUpPanel({
  onBack,
  onLogin,
  onDone,
}: {
  onBack: () => void;
  onLogin: () => void;
  onDone: () => void;
}) {
  const { signUp } = useApp();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const result = await signUp({ name, phone, email, password });
      if (!result.ok) {
        setError(result.message);
        return;
      }
      tap("success");
      onDone();
    } catch {
      setError("Could not create the account. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View>
      <Pressable accessibilityRole="button" onPress={onBack} style={styles.back}>
        <Text style={styles.backLabel}>Back</Text>
      </Pressable>
      <Text style={styles.panelTitle}>Sign up</Text>
      <Text style={styles.panelLede}>Create your account. After this, Swift asks for your ID scan and a live facial check.</Text>
      <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" placeholder="As on your ID" />
      <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0XX XXX XXXX" />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        placeholder="you@email.com"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        textContentType="newPassword"
        placeholder="At least 6 characters"
      />
      {error ? <Text style={styles.formError}>{error}</Text> : null}
      <Button label={busy ? "Creating…" : "Create account"} disabled={busy} onPress={() => void submit()} />
      <Pressable accessibilityRole="button" onPress={onLogin} style={styles.switch}>
        <Text style={styles.switchText}>
          Already have an account? <Text style={styles.switchStrong}>Log in</Text>
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#07111F",
  },
  pageContent: {
    flexGrow: 1,
  },
  stage: {
    backgroundColor: "#0B1628",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingVertical: 28,
    paddingHorizontal: 20,
    alignItems: "center",
  },
  pair: {
    flexDirection: "row",
    alignItems: "stretch",
    maxWidth: 820,
    width: "100%",
    ...Platform.select({
      web: { boxShadow: "0 24px 60px rgba(15, 23, 42, 0.12)" } as object,
      default: {},
    }),
  },
  panel: {
    flex: 1.05,
    backgroundColor: colors.card,
    paddingHorizontal: 28,
    paddingVertical: 24,
    minWidth: 0,
    justifyContent: "center",
  },
  chapter: {
    backgroundColor: "#07111F",
    paddingHorizontal: 40,
    paddingTop: 36,
    paddingBottom: 48,
    maxWidth: 860,
    width: "100%",
  },
  chapterIndex: {
    color: "#8AA0B8",
    fontFamily: fonts.bodyMedium,
    fontSize: 18,
    marginBottom: 8,
  },
  chapterTitle: {
    fontFamily: fonts.serif,
    color: "#FFFFFF",
    fontSize: 64,
    lineHeight: 68,
    letterSpacing: -1.5,
  },
  chapterBody: {
    marginTop: 12,
    maxWidth: 640,
    color: "#93A4BA",
    fontSize: 20,
    lineHeight: 30,
  },
  phone: {
    width: 340,
    maxWidth: "46%",
    backgroundColor: "#07111F",
    overflow: "hidden",
  },
  phoneFill: {
    width: "100%",
    maxWidth: "100%",
    flex: 1,
  },
  phoneScroll: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 22,
    paddingBottom: 18,
    justifyContent: "space-between",
  },
  orbLarge: {
    position: "absolute",
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: "#1D4ED8",
    top: -54,
    right: -42,
  },
  orbSmall: {
    position: "absolute",
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#3B82F6",
    top: 28,
    right: -36,
  },
  brand: {
    fontFamily: fonts.bodySemi,
    color: "#FFFFFF",
    fontSize: 22,
    letterSpacing: -0.3,
  },
  headline: {
    fontFamily: fonts.bodySemi,
    color: "#FFFFFF",
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1,
    marginTop: 18,
    paddingRight: 36,
  },
  live: {
    marginTop: 18,
    padding: 14,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
  },
  liveLabel: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 13,
  },
  liveValue: {
    color: "#FFFFFF",
    fontFamily: fonts.bodySemi,
    fontSize: 34,
    lineHeight: 38,
    letterSpacing: -1,
    marginTop: 2,
  },
  liveMeta: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 14,
    marginTop: 4,
  },
  features: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 14,
  },
  feature: {
    width: "48%",
    flexGrow: 1,
    flexBasis: "46%",
    maxWidth: "48%",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  featureIndex: {
    color: "rgba(255,255,255,0.45)",
    fontSize: 12,
    fontFamily: fonts.bodyMedium,
  },
  featureLabel: {
    color: "#FFFFFF",
    fontFamily: fonts.bodySemi,
    fontSize: 16,
    marginTop: 6,
  },
  actions: {
    marginTop: 16,
    gap: 8,
  },
  primary: {
    backgroundColor: "#FFFFFF",
    borderRadius: radius.md,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryTitle: {
    fontFamily: fonts.bodySemi,
    color: "#07111F",
    fontSize: 16,
  },
  secondary: {
    borderRadius: radius.md,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
  },
  secondaryTitle: {
    fontFamily: fonts.bodySemi,
    color: "#FFFFFF",
    fontSize: 16,
  },
  pressed: {
    opacity: 0.88,
  },
  back: {
    alignSelf: "flex-start",
    marginBottom: space[5],
  },
  backLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.inkSoft,
  },
  panelTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 32,
    lineHeight: 38,
    marginBottom: space[2],
  },
  panelLede: {
    color: colors.mute,
    fontSize: 15,
    lineHeight: 22,
    marginBottom: space[5],
  },
  formError: {
    color: colors.clay,
    marginBottom: space[3],
    lineHeight: 20,
  },
  switch: {
    marginTop: space[4],
    alignItems: "center",
  },
  switchText: {
    color: colors.mute,
    fontSize: 14,
  },
  switchStrong: {
    color: colors.ink,
    fontFamily: fonts.bodySemi,
  },
});
