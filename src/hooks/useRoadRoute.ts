import { useEffect, useRef, useState } from "react";
import type { LatLng } from "../components/mapGeometry";
import { fetchRoadRoute, type RoadRoute } from "../lib/roadRoute";

/**
 * Live road route between two points. Re-fetches when endpoints move meaningfully
 * (navigation) or when either end is first set.
 */
export function useRoadRoute(
  from: LatLng | null | undefined,
  to: LatLng | null | undefined,
  options?: { enabled?: boolean; live?: boolean },
) {
  const enabled = options?.enabled !== false;
  const live = Boolean(options?.live);
  const [route, setRoute] = useState<RoadRoute | null>(null);
  const lastKey = useRef("");

  useEffect(() => {
    if (!enabled || !from || !to) {
      setRoute(null);
      lastKey.current = "";
      return;
    }

    const precision = live ? 3 : 4;
    const key =
      `${from.latitude.toFixed(precision)},${from.longitude.toFixed(precision)}→` +
      `${to.latitude.toFixed(precision)},${to.longitude.toFixed(precision)}`;
    if (key === lastKey.current) return;

    const controller = new AbortController();
    let alive = true;
    const timer = setTimeout(() => {
      void fetchRoadRoute(from, to, { signal: controller.signal, skipCache: live })
        .then((next) => {
          if (!alive) return;
          lastKey.current = key;
          setRoute(next);
        })
        .catch(() => undefined);
    }, live ? 450 : 0);

    return () => {
      alive = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [enabled, live, from?.latitude, from?.longitude, to?.latitude, to?.longitude]);

  return route;
}
