import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY = "swift.recent.routes.v1";

export type RecentRoute = {
  fromAddress: string;
  toAddress: string;
  fromId: string;
  toId: string;
  fromLat: number;
  fromLng: number;
  toLat: number;
  toLng: number;
};

export async function loadRecentRoutes(): Promise<RecentRoute[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as RecentRoute[];
    return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
  } catch {
    return [];
  }
}

export async function rememberRoute(route: RecentRoute) {
  const current = await loadRecentRoutes();
  const next = [route, ...current.filter((item) => item.fromAddress !== route.fromAddress || item.toAddress !== route.toAddress)].slice(0, 4);
  await AsyncStorage.setItem(KEY, JSON.stringify(next));
  return next;
}
