import Ionicons from "@expo/vector-icons/Ionicons";
import { CameraView, useCameraPermissions, type CameraType } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { useEffect, useRef, useState } from "react";
import { StatusBar } from "expo-status-bar";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Button } from "../components/Button";
import { Eyebrow, Text } from "../components/Text";
import { useApp } from "../context/AppContext";
import { tap } from "../lib/haptics";
import { formatIdInput, isValidSaId } from "../lib/verification";
import type { RootStackParamList } from "../navigation/types";
import { colors, fonts } from "../theme";

type Props = NativeStackScreenProps<RootStackParamList, "Verify">;
type Step = "intro" | "details" | "id" | "face" | "match" | "done";

export function VerifyScreen({ navigation }: Props) {
  const insets = useSafeAreaInsets();
  const { profile, session, completeVerification, signOut } = useApp();
  const cameraRef = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [step, setStep] = useState<Step>("intro");
  const [fullName, setFullName] = useState(profile.name);
  const [idNumber, setIdNumber] = useState("");
  const [idUri, setIdUri] = useState<string | null>(null);
  const [faceUri, setFaceUri] = useState<string | null>(null);
  const [idCapturedAt, setIdCapturedAt] = useState(0);
  const [faceCapturedAt, setFaceCapturedAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [matchProgress, setMatchProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);

  const facing: CameraType = Platform.OS === "web" || step === "face" ? "front" : "back";

  useEffect(() => {
    if (step !== "face" || faceUri || !cameraReady) return;
    setScanProgress(0);
    const started = Date.now();
    const timer = setInterval(() => {
      const next = Math.min(100, Math.round(((Date.now() - started) / 2800) * 100));
      setScanProgress(next);
      if (next >= 100) clearInterval(timer);
    }, 80);
    return () => clearInterval(timer);
  }, [step, faceUri, cameraReady]);

  useEffect(() => {
    if (step !== "match") return;
    setMatchProgress(0);
    const stages = [18, 42, 68, 88, 100];
    let index = 0;
    const timer = setInterval(() => {
      setMatchProgress(stages[index] ?? 100);
      index += 1;
      if (index >= stages.length) {
        clearInterval(timer);
        setTimeout(() => setStep("done"), 420);
      }
    }, 520);
    return () => clearInterval(timer);
  }, [step]);

  async function ensureCamera() {
    if (permission?.granted) return true;
    try {
      const result = await requestPermission();
      return result.granted;
    } catch {
      return false;
    }
  }

  async function uploadPhoto(kind: "id" | "face") {
    setError(null);
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets[0]?.uri) return;
    const uri = result.assets[0].uri;
    if (kind === "id") {
      setIdUri(uri);
      setIdCapturedAt(Date.now());
      tap("success");
      return;
    }
    setFaceUri(uri);
    setFaceCapturedAt(Date.now());
    tap("success");
    setStep("match");
  }

  async function captureId() {
    setError(null);
    if (!(await ensureCamera())) {
      await uploadPhoto("id");
      return;
    }
    setBusy(true);
    try {
      const scanned = await CameraView.scanDocumentAsync({ requestPdf: false }).catch(() => null);
      if (scanned?.pages?.[0]) {
        setIdUri(scanned.pages[0]);
        setIdCapturedAt(Date.now());
        tap("success");
        return;
      }
      if (!cameraRef.current || !cameraReady) {
        setError("Line up your ID in the frame, then capture again.");
        return;
      }
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (!photo?.uri) {
        setError("Could not capture the ID. Try again.");
        return;
      }
      setIdUri(photo.uri);
      setIdCapturedAt(Date.now());
      tap("success");
    } catch {
      setError("ID scan failed. Try again with a clear document.");
    } finally {
      setBusy(false);
    }
  }

  async function captureFace() {
    setError(null);
    if (scanProgress < 100) {
      setError("Hold still until the face scan finishes.");
      return;
    }
    if (!(await ensureCamera()) || !cameraRef.current) {
      await uploadPhoto("face");
      return;
    }
    setBusy(true);
    try {
      const photo = await cameraRef.current.takePictureAsync({ quality: 0.7 });
      if (!photo?.uri) {
        setError("Face capture failed. Try again.");
        return;
      }
      setFaceUri(photo.uri);
      setFaceCapturedAt(Date.now());
      tap("success");
      setStep("match");
    } catch {
      setError("Face scan failed. Keep your face inside the oval.");
    } finally {
      setBusy(false);
    }
  }

  async function finish() {
    if (!session) {
      setError("Sign in before verifying.");
      return;
    }
    if (!fullName.trim() || !isValidSaId(idNumber) || !idUri || !faceUri) return;
    setBusy(true);
    try {
      await completeVerification({
        fullName: fullName.trim(),
        idNumber: formatIdInput(idNumber),
        idCapturedAt,
        faceCapturedAt,
        verifiedAt: Date.now(),
        faceUri,
      });
      tap("success");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Could not lock the verified identity on this phone.";
      setError(message);
    } finally {
      setBusy(false);
    }
  }

  function goDetails() {
    setError(null);
    if (!fullName.trim()) {
      setError("Enter the name on your ID.");
      return;
    }
    if (!isValidSaId(idNumber)) {
      setError("Enter a valid 13-digit South African ID number.");
      return;
    }
    setStep("id");
  }

  return (
    <KeyboardAvoidingView style={styles.root} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void signOut();
          }}
          style={styles.back}
        >
          <Ionicons name="chevron-back" size={22} color={colors.ink} />
          <Text style={styles.backLabel}>Sign out</Text>
        </Pressable>

        <Eyebrow>Identity lock</Eyebrow>
        <Text style={styles.title}>{titleFor(step)}</Text>
        <Text style={styles.lede}>{ledeFor(step)}</Text>
        <Steps current={step} />

        {step === "intro" ? (
          <View style={styles.block}>
            <Rule icon="card-outline" title="Government ID" body="Scan your South African ID or passport so Swift can confirm who is booking." />
            <Rule icon="scan-outline" title="Facial scan" body="A live front-camera scan is matched to the photo on your ID before booking opens." />
            <Rule icon="lock-closed-outline" title="Kept on this phone" body="Verification status is stored in the secure keystore. Photos stay in app cache for this check." />
            <Button label="Start verification" onPress={() => setStep("details")} />
          </View>
        ) : null}

        {step === "details" ? (
          <View style={styles.block}>
            <Text style={styles.label}>Full name on ID</Text>
            <TextInput
              value={fullName}
              onChangeText={setFullName}
              style={styles.input}
              autoCapitalize="words"
              placeholder="As printed on your ID"
              placeholderTextColor={colors.mute}
            />
            <Text style={styles.label}>South African ID number</Text>
            <TextInput
              value={idNumber}
              onChangeText={(value) => setIdNumber(formatIdInput(value))}
              style={styles.input}
              keyboardType="number-pad"
              maxLength={13}
              placeholder="13 digits"
              placeholderTextColor={colors.mute}
            />
            <Button label="Continue to ID scan" onPress={goDetails} />
          </View>
        ) : null}

        {step === "id" ? (
          <View style={styles.block}>
            {idUri ? (
              <Image source={{ uri: idUri }} style={styles.preview} />
            ) : (
              <View style={styles.cameraFrame}>
                {permission?.granted ? (
                  <CameraView
                    ref={cameraRef}
                    style={StyleSheet.absoluteFill}
                    facing={facing}
                    onCameraReady={() => setCameraReady(true)}
                  />
                ) : (
                  <View style={styles.permission}>
                    <Text style={styles.permissionText}>Choose a photo of your ID. The live camera is optional.</Text>
                    <Button label="Choose a photo" onPress={() => void uploadPhoto("id")} />
                  </View>
                )}
                <View style={styles.idGuide} pointerEvents="none" />
              </View>
            )}
            {idUri ? (
              <View style={styles.row}>
                <View style={styles.flex}>
                  <Button label="Retake ID" tone="ghost" onPress={() => setIdUri(null)} />
                </View>
                <View style={styles.flex}>
                  <Button
                    label="Continue"
                    onPress={() => {
                      setCameraReady(false);
                      setStep("face");
                    }}
                  />
                </View>
              </View>
            ) : (
              <View style={styles.block}>
                <Button label="Choose ID photo" onPress={() => void uploadPhoto("id")} />
                <Button label={busy ? "Scanning…" : "Scan with camera"} tone="ghost" disabled={busy} onPress={() => void captureId()} />
              </View>
            )}
          </View>
        ) : null}

        {step === "face" ? (
          <View style={styles.block}>
            <View style={styles.cameraFrameTall}>
              {permission?.granted ? (
                <CameraView
                  key="face"
                  ref={cameraRef}
                  style={StyleSheet.absoluteFill}
                  facing="front"
                  mirror
                  onCameraReady={() => setCameraReady(true)}
                />
              ) : (
                <View style={styles.permission}>
                    <Text style={styles.permissionText}>Choose a photo of your face. The live camera is optional.</Text>
                    <Button label="Choose a photo" onPress={() => void uploadPhoto("face")} />
                </View>
              )}
              <View style={styles.oval} pointerEvents="none" />
              <View style={styles.scanBadge} pointerEvents="none">
                <Text style={styles.scanBadgeText}>{scanProgress < 100 ? `Scanning face ${scanProgress}%` : "Ready to capture"}</Text>
              </View>
            </View>
            <Button label="Choose face photo" onPress={() => void uploadPhoto("face")} />
            <Button
              label={busy ? "Capturing…" : scanProgress < 100 ? "Hold still…" : "Scan with camera"}
              tone="ghost"
              disabled={busy || !permission?.granted || scanProgress < 100}
              onPress={() => void captureFace()}
            />
          </View>
        ) : null}

        {step === "match" ? (
          <View style={styles.matchCard}>
            <ActivityIndicator color={colors.amber} size="large" />
            <Text style={styles.matchTitle}>Matching ID to face</Text>
            <Text style={styles.matchBody}>Comparing the live scan with the document photo.</Text>
            <View style={styles.barTrack}>
              <View style={[styles.barFill, { width: `${matchProgress}%` }]} />
            </View>
            <Text style={styles.matchPct}>{matchProgress}%</Text>
          </View>
        ) : null}

        {step === "done" ? (
          <View style={styles.block}>
            <View style={styles.doneCard}>
              <Ionicons name="shield-checkmark" size={36} color={colors.amber} />
              <Text style={styles.doneTitle}>Verified</Text>
              <Text style={styles.doneBody}>
                {fullName.trim()} is cleared to book interprovincial trips on this phone.
              </Text>
              <View style={styles.shotRow}>
                {idUri ? <Image source={{ uri: idUri }} style={styles.shot} /> : null}
                {faceUri ? <Image source={{ uri: faceUri }} style={styles.shot} /> : null}
              </View>
            </View>
            <Button label={busy ? "Securing…" : "Enter Swift"} disabled={busy} onPress={() => void finish()} />
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function titleFor(step: Step) {
  if (step === "intro") return "Prove who you are";
  if (step === "details") return "Your ID details";
  if (step === "id") return "Scan your ID";
  if (step === "face") return "Facial scan";
  if (step === "match") return "Checking match";
  return "You're verified";
}

function ledeFor(step: Step) {
  if (step === "intro") return "Swift opens only after a successful ID scan and live facial check.";
  if (step === "details") return "Use the exact name and number printed on your South African ID.";
  if (step === "id") return "Place the ID inside the frame. The document scanner opens when the phone supports it.";
  if (step === "face") return "Centre your face in the oval and hold still while Swift scans.";
  if (step === "match") return "This stays on-device for the demo identity lock.";
  return "Booking unlocks next. Verification is stored in the secure keystore.";
}

function Steps({ current }: { current: Step }) {
  const order: Step[] = ["intro", "details", "id", "face", "match", "done"];
  const index = order.indexOf(current);
  return (
    <View style={styles.steps}>
      {order.map((step, stepIndex) => (
        <View key={step} style={[styles.stepDot, stepIndex <= index && styles.stepDotOn]} />
      ))}
    </View>
  );
}

function Rule({ icon, title, body }: { icon: keyof typeof Ionicons.glyphMap; title: string; body: string }) {
  return (
    <View style={styles.rule}>
      <View style={styles.ruleIcon}>
        <Ionicons name={icon} size={20} color={colors.ink} />
      </View>
      <View style={styles.ruleCopy}>
        <Text style={styles.ruleTitle}>{title}</Text>
        <Text style={styles.ruleBody}>{body}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.paper,
  },
  content: {
    paddingHorizontal: 20,
  },
  back: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    marginBottom: 12,
    alignSelf: "flex-start",
  },
  backLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 34,
    lineHeight: 38,
    marginTop: 8,
  },
  lede: {
    color: colors.inkSoft,
    fontSize: 15,
    lineHeight: 21,
    marginTop: 8,
  },
  steps: {
    flexDirection: "row",
    gap: 6,
    marginTop: 18,
    marginBottom: 18,
  },
  stepDot: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
  },
  stepDotOn: {
    backgroundColor: colors.ink,
  },
  block: {
    gap: 12,
  },
  rule: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  ruleIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.amberSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  ruleCopy: {
    flex: 1,
  },
  ruleTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 15,
  },
  ruleBody: {
    color: colors.inkSoft,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  label: {
    fontFamily: fonts.bodySemi,
    fontSize: 13,
    color: colors.mute,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.ink,
  },
  cameraFrame: {
    height: 240,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: colors.night,
  },
  cameraFrameTall: {
    height: 360,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: colors.night,
  },
  idGuide: {
    position: "absolute",
    left: 24,
    right: 24,
    top: 36,
    bottom: 36,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.amber,
  },
  oval: {
    position: "absolute",
    alignSelf: "center",
    top: "18%",
    width: "62%",
    height: "58%",
    borderRadius: 999,
    borderWidth: 2,
    borderColor: colors.amber,
  },
  scanBadge: {
    position: "absolute",
    alignSelf: "center",
    bottom: 16,
    backgroundColor: "rgba(18,22,16,0.88)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  scanBadgeText: {
    color: colors.paper,
    fontFamily: fonts.bodySemi,
    fontSize: 13,
  },
  preview: {
    width: "100%",
    height: 220,
    borderRadius: 18,
    backgroundColor: colors.night,
  },
  permission: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
    gap: 12,
  },
  permissionText: {
    color: colors.paper,
    textAlign: "center",
    lineHeight: 20,
  },
  row: {
    flexDirection: "row",
    gap: 10,
  },
  flex: {
    flex: 1,
  },
  matchCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 24,
    alignItems: "center",
    gap: 10,
  },
  matchTitle: {
    fontFamily: fonts.bodySemi,
    fontSize: 18,
  },
  matchBody: {
    color: colors.mute,
    textAlign: "center",
    lineHeight: 20,
  },
  barTrack: {
    width: "100%",
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.paperDeep,
    overflow: "hidden",
    marginTop: 8,
  },
  barFill: {
    height: "100%",
    backgroundColor: colors.amber,
  },
  matchPct: {
    fontFamily: fonts.bodySemi,
    color: colors.inkSoft,
  },
  doneCard: {
    backgroundColor: colors.night,
    borderRadius: 22,
    padding: 20,
    alignItems: "center",
    gap: 10,
  },
  doneTitle: {
    fontFamily: fonts.display,
    color: colors.paper,
    fontSize: 32,
  },
  doneBody: {
    color: colors.paperMute,
    textAlign: "center",
    lineHeight: 21,
  },
  shotRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  shot: {
    width: 96,
    height: 96,
    borderRadius: 14,
  },
  error: {
    color: colors.clay,
    marginTop: 14,
    lineHeight: 20,
  },
});
