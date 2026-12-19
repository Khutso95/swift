import * as FileSystem from "expo-file-system/legacy";
import * as ImagePicker from "expo-image-picker";

const PHOTO_NAME = "swift-passenger-photo.jpg";

function destinationUri() {
  const root = FileSystem.documentDirectory;
  if (!root) throw new Error("This device cannot store a profile photo.");
  return `${root}${PHOTO_NAME}`;
}

/** Copy a temporary camera / picker URI into app documents so it survives reloads. */
export async function persistProfilePhoto(sourceUri: string): Promise<string> {
  const to = destinationUri();
  const info = await FileSystem.getInfoAsync(to);
  if (info.exists) {
    await FileSystem.deleteAsync(to, { idempotent: true });
  }
  await FileSystem.copyAsync({ from: sourceUri, to });
  return to;
}

export async function pickProfilePhotoFromLibrary(): Promise<string | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Allow photo library access to set your profile picture.");
  }
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
  });
  if (result.canceled || !result.assets[0]?.uri) return null;
  return persistProfilePhoto(result.assets[0].uri);
}

export async function captureProfilePhoto(): Promise<string | null> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) {
    throw new Error("Allow camera access to take your profile picture.");
  }
  const result = await ImagePicker.launchCameraAsync({
    allowsEditing: true,
    aspect: [1, 1],
    quality: 0.75,
    cameraType: ImagePicker.CameraType.front,
  });
  if (result.canceled || !result.assets[0]?.uri) return null;
  return persistProfilePhoto(result.assets[0].uri);
}
