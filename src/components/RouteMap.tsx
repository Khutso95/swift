import { createElement, useEffect, useId, useState } from "react";
import { StyleSheet, View } from "react-native";
import { GOOGLE_MAPS_API_KEY } from "../lib/config";
import { fetchRoadRoute } from "../lib/roadRoute";
import { MapChrome } from "./MapChrome";
import { routeCoordinates, type LatLng, type RouteMapProps } from "./mapGeometry";
import { uberMapStyle, uberRoute } from "./uberMapStyle";

/**
 * Web map — prefers Google Maps + the same Uber tint as RouteMap.native.tsx.
 * Falls back to MapLibre (OpenFreeMap) recolored to that palette when no API key is set.
 */

type LatLngLiteral = { lat: number; lng: number };

type GoogleMapsNs = {
  Map: new (
    el: HTMLElement,
    opts: {
      center: LatLngLiteral;
      zoom: number;
      styles?: unknown[];
      disableDefaultUI?: boolean;
      zoomControl?: boolean;
      mapTypeControl?: boolean;
      streetViewControl?: boolean;
      fullscreenControl?: boolean;
      clickableIcons?: boolean;
      gestureHandling?: string;
    },
  ) => GoogleMap;
  Marker: new (opts: {
    map: GoogleMap;
    position: LatLngLiteral;
    title?: string;
    draggable?: boolean;
    icon?: unknown;
    label?: unknown;
  }) => GoogleMarker;
  Polyline: new (opts: {
    map: GoogleMap;
    path: LatLngLiteral[];
    strokeColor: string;
    strokeOpacity?: number;
    strokeWeight: number;
    zIndex?: number;
  }) => { setMap: (map: GoogleMap | null) => void };
  LatLngBounds: new () => {
    extend: (p: LatLngLiteral) => void;
  };
  Size: new (w: number, h: number) => unknown;
  Point: new (x: number, y: number) => unknown;
  SymbolPath: { CIRCLE: unknown };
  InfoWindow: new (opts: {
    content?: string | HTMLElement;
    disableAutoPan?: boolean;
    headerDisabled?: boolean;
    pixelOffset?: unknown;
  }) => {
    open: (opts: { map: GoogleMap; anchor?: GoogleMarker }) => void;
    close: () => void;
  };
  event: {
    addListener: (target: unknown, name: string, handler: (...args: never[]) => void) => { remove: () => void };
    clearInstanceListeners: (target: unknown) => void;
  };
};

type GoogleMap = {
  fitBounds: (bounds: unknown, padding?: number) => void;
  setCenter: (c: LatLngLiteral) => void;
  setZoom: (z: number) => void;
  panTo: (c: LatLngLiteral) => void;
};

type GoogleMarker = {
  setMap: (map: GoogleMap | null) => void;
  getPosition: () => { lat: () => number; lng: () => number } | null;
  setPosition: (p: LatLngLiteral) => void;
};

type MapLibreMap = {
  remove: () => void;
  resize: () => void;
  setCenter: (center: [number, number]) => void;
  setZoom: (zoom: number) => void;
  fitBounds: (
    bounds: [[number, number], [number, number]],
    options?: { padding?: number; maxZoom?: number },
  ) => void;
  addControl: (control: unknown, position?: string) => void;
  on: (event: string, handler: (e?: { lngLat?: { lng: number; lat: number } }) => void) => void;
  off: (event: string, handler?: (e?: { lngLat?: { lng: number; lat: number } }) => void) => void;
  getStyle: () => { layers?: { id: string; type: string }[] };
  setPaintProperty: (layerId: string, name: string, value: unknown) => void;
  addSource: (id: string, source: unknown) => void;
  addLayer: (layer: unknown) => void;
  getSource: (id: string) => { setData?: (data: unknown) => void } | undefined;
};

type MapLibreNamespace = {
  Map: new (options: {
    container: HTMLElement;
    style: string;
    center?: [number, number];
    zoom?: number;
    attributionControl?: boolean;
  }) => MapLibreMap;
  NavigationControl: new (options?: { showCompass?: boolean }) => unknown;
  Marker: new (options?: { element?: HTMLElement; draggable?: boolean; anchor?: string }) => MapLibreMarker;
};

type MapLibreMarker = {
  setLngLat: (lngLat: [number, number]) => MapLibreMarker;
  addTo: (map: MapLibreMap) => MapLibreMarker;
  remove: () => void;
  on: (event: string, handler: () => void) => void;
  getLngLat: () => { lng: number; lat: number };
};

declare global {
  interface Window {
    google?: { maps: GoogleMapsNs };
    maplibregl?: MapLibreNamespace;
    __swiftGoogleMapsPromise?: Promise<GoogleMapsNs>;
  }
}

const MAPLIBRE_CSS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css";
const MAPLIBRE_JS = "https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js";
const BASE_STYLE = "https://tiles.openfreemap.org/styles/liberty";

function loadGoogleMaps(key: string): Promise<GoogleMapsNs> {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (window.__swiftGoogleMapsPromise) return window.__swiftGoogleMapsPromise;

  window.__swiftGoogleMapsPromise = new Promise((resolve, reject) => {
    const callback = `__swiftGoogleMapsReady_${Date.now()}`;
    (window as unknown as Record<string, () => void>)[callback] = () => {
      if (window.google?.maps) resolve(window.google.maps);
      else reject(new Error("Google Maps missing"));
      delete (window as unknown as Record<string, unknown>)[callback];
    };
    const script = document.createElement("script");
    script.async = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&callback=${callback}`;
    script.onerror = () => reject(new Error("Google Maps failed to load"));
    document.head.appendChild(script);
  });

  return window.__swiftGoogleMapsPromise;
}

let mapLibrePromise: Promise<MapLibreNamespace> | null = null;

function loadMapLibre(): Promise<MapLibreNamespace> {
  if (typeof window === "undefined") return Promise.reject(new Error("No window"));
  if (window.maplibregl) return Promise.resolve(window.maplibregl);
  if (mapLibrePromise) return mapLibrePromise;

  mapLibrePromise = new Promise((resolve, reject) => {
    if (!document.querySelector(`link[href="${MAPLIBRE_CSS}"]`)) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = MAPLIBRE_CSS;
      document.head.appendChild(link);
    }
    const existing = document.querySelector(`script[src="${MAPLIBRE_JS}"]`) as HTMLScriptElement | null;
    if (existing) {
      existing.addEventListener("load", () =>
        window.maplibregl ? resolve(window.maplibregl) : reject(new Error("MapLibre missing")),
      );
      if (window.maplibregl) resolve(window.maplibregl);
      return;
    }
    const script = document.createElement("script");
    script.src = MAPLIBRE_JS;
    script.async = true;
    script.onload = () => (window.maplibregl ? resolve(window.maplibregl) : reject(new Error("MapLibre missing")));
    script.onerror = () => reject(new Error("MapLibre failed to load"));
    document.head.appendChild(script);
  });

  return mapLibrePromise;
}

function applyUberTint(map: MapLibreMap) {
  const layers = map.getStyle()?.layers ?? [];
  for (const layer of layers) {
    const id = layer.id.toLowerCase();
    const isWater = /water|ocean|river|lake|sea/.test(id);
    const isPark = /park|grass|wood|forest|pitch|garden|landcover-grass/.test(id);
    const isHighway = /motorway|trunk|primary|highway/.test(id);
    const isRoad = /road|street|secondary|tertiary|residential|service|path|transport|bridge|minor/.test(id);
    try {
      if (layer.type === "background") map.setPaintProperty(layer.id, "background-color", "#DDE2E3");
      if (layer.type === "fill" || layer.type === "fill-extrusion") {
        if (isWater) map.setPaintProperty(layer.id, "fill-color", "#A6CBE3");
        else if (isPark) map.setPaintProperty(layer.id, "fill-color", "#A9DE83");
        else map.setPaintProperty(layer.id, "fill-color", "#DDE2E3");
        if (layer.type === "fill-extrusion") {
          map.setPaintProperty(layer.id, "fill-extrusion-color", "#DDE2E3");
          map.setPaintProperty(layer.id, "fill-extrusion-opacity", 0.3);
        }
      }
      if (layer.type === "line") {
        if (isWater) map.setPaintProperty(layer.id, "line-color", "#A6CBE3");
        else if (isHighway) map.setPaintProperty(layer.id, "line-color", "#C1D1D6");
        else if (isRoad) map.setPaintProperty(layer.id, "line-color", "#FFFFFF");
        else if (/boundary|admin/.test(id)) map.setPaintProperty(layer.id, "line-color", "#CFD4D5");
        else if (/rail|transit|subway/.test(id)) map.setPaintProperty(layer.id, "line-color", "#B4CBD4");
        else map.setPaintProperty(layer.id, "line-color", "#CFD4D5");
      }
      if (layer.type === "symbol") {
        if (/poi|shop|bus|amenity|airport/.test(id)) {
          try {
            map.setPaintProperty(layer.id, "icon-opacity", 0);
            map.setPaintProperty(layer.id, "text-opacity", 0);
          } catch {
            /* ignore */
          }
          continue;
        }
        map.setPaintProperty(layer.id, "text-color", isWater ? "#7492A8" : isRoad || isHighway ? "#41626B" : "#7492A8");
        try {
          map.setPaintProperty(layer.id, "text-halo-color", "#FFFFFF");
          map.setPaintProperty(layer.id, "text-halo-width", 1.25);
        } catch {
          /* ignore */
        }
      }
    } catch {
      /* ignore unsupported paint */
    }
  }
}

function originIcon(gmaps: GoogleMapsNs) {
  return {
    path: gmaps.SymbolPath.CIRCLE,
    scale: 8,
    fillColor: "#000000",
    fillOpacity: 1,
    strokeColor: "#FFFFFF",
    strokeWeight: 3,
  };
}

function destinationSvg() {
  return {
    url:
      "data:image/svg+xml;charset=UTF-8," +
      encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="36" viewBox="0 0 28 36"><rect x="5" y="2" width="18" height="18" rx="4" fill="#000"/><rect x="11" y="8" width="6" height="6" rx="1" fill="#fff"/><path d="M6 20 L14 32 L22 20 Z" fill="#000"/></svg>`,
      ),
    scaledSize: undefined as unknown,
    anchor: undefined as unknown,
  };
}

function makePin(kind: "from" | "to") {
  const el = document.createElement("div");
  if (kind === "from") {
    el.innerHTML =
      '<div style="width:18px;height:18px;border-radius:999px;background:#fff;border:2px solid rgba(0,0,0,.14);box-shadow:0 1px 4px rgba(0,0,0,.25);display:flex;align-items:center;justify-content:center"><div style="width:8px;height:8px;border-radius:999px;background:#000"></div></div>';
  } else {
    el.innerHTML =
      '<div style="width:22px;height:28px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.25))"><div style="width:18px;height:18px;border-radius:4px;background:#000;margin:0 auto;display:flex;align-items:center;justify-content:center"><div style="width:6px;height:6px;border-radius:1px;background:#fff"></div></div><div style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:10px solid #000;margin:-1px auto 0"></div></div>';
  }
  return el;
}

function shortPinLabel(value: string | null | undefined, fallback: string) {
  const raw = (value ?? "").trim() || fallback;
  const first = raw.split(",")[0]?.trim() || raw;
  return first.length > 28 ? `${first.slice(0, 27)}…` : first;
}

function makeLabel(text: string) {
  const wrap = document.createElement("div");
  wrap.style.cssText = "display:flex;flex-direction:column;align-items:center";
  const el = document.createElement("div");
  el.style.cssText =
    "background:#fff;border-radius:6px;padding:4px 8px;font:600 11px/1.2 Outfit,system-ui,sans-serif;color:#000;box-shadow:0 1px 4px rgba(0,0,0,.12);white-space:nowrap;max-width:140px;overflow:hidden;text-overflow:ellipsis;margin-bottom:6px";
  el.textContent = text;
  wrap.appendChild(el);
  return wrap;
}

export function RouteMap(props: RouteMapProps) {
  const {
    from,
    to,
    fromCoordinate,
    toCoordinate,
    height = 300,
    framed,
    bleed = false,
    caption,
    captionInset,
    editable = false,
    editing = null,
    onPickCoordinate,
    onDragEnd,
    showEndpointLabels = true,
    path = null,
    fromLabel = null,
    toLabel = null,
  } = props;

  const reactId = useId().replace(/:/g, "");
  const containerId = `swift-map-${reactId}`;
  const fromPoint = fromCoordinate ?? { latitude: from.lat, longitude: from.lng };
  const toPoint = to ? toCoordinate ?? { latitude: to.lat, longitude: to.lng } : null;
  const fromPinLabel = shortPinLabel(fromLabel, from.name);
  const toPinLabel = shortPinLabel(toLabel, to?.name ?? "Drop-off");
  const same = Boolean(to && to.province === from.province);
  const stroke = same ? uberRoute.invalid : uberRoute.valid;
  const useGoogle = Boolean(GOOGLE_MAPS_API_KEY);
  const [roadLine, setRoadLine] = useState<LatLng[]>([]);

  useEffect(() => {
    if (path && path.length >= 2) {
      setRoadLine([...path]);
      return;
    }
    if (!to || !toPoint) {
      setRoadLine([]);
      return;
    }
    let alive = true;
    const controller = new AbortController();
    void fetchRoadRoute(fromPoint, toPoint, { signal: controller.signal }).then((route) => {
      if (!alive) return;
      setRoadLine(route.coordinates);
    });
    return () => {
      alive = false;
      controller.abort();
    };
  }, [
    path,
    to,
    fromPoint.latitude,
    fromPoint.longitude,
    toPoint?.latitude,
    toPoint?.longitude,
  ]);

  const linePoints: LatLng[] =
    roadLine.length >= 2
      ? roadLine
      : to && toPoint
        ? routeCoordinates(
            { ...from, lat: fromPoint.latitude, lng: fromPoint.longitude },
            { ...to, lat: toPoint.latitude, lng: toPoint.longitude },
            48,
          )
        : [];
  const lineKey =
    linePoints.length > 0
      ? `${linePoints.length}:${linePoints[0].latitude.toFixed(4)},${linePoints[0].longitude.toFixed(4)}:${linePoints[linePoints.length - 1].latitude.toFixed(4)},${linePoints[linePoints.length - 1].longitude.toFixed(4)}`
      : "none";

  useEffect(() => {
    let alive = true;
    const cleanups: Array<() => void> = [];

    const host = () => document.getElementById(containerId);
    const routePts = linePoints;

    if (useGoogle) {
      void loadGoogleMaps(GOOGLE_MAPS_API_KEY)
        .then((gmaps) => {
          if (!alive) return;
          const el = host();
          if (!el) return;
          el.innerHTML = "";

          const map = new gmaps.Map(el, {
            center: { lat: fromPoint.latitude, lng: fromPoint.longitude },
            zoom: 11,
            styles: uberMapStyle,
            disableDefaultUI: true,
            zoomControl: true,
            mapTypeControl: false,
            streetViewControl: false,
            fullscreenControl: false,
            clickableIcons: false,
            gestureHandling: "greedy",
          });

          const destIcon = destinationSvg();
          destIcon.scaledSize = new gmaps.Size(28, 36);
          destIcon.anchor = new gmaps.Point(14, 34);

          const fromMarker = new gmaps.Marker({
            map,
            position: { lat: fromPoint.latitude, lng: fromPoint.longitude },
            title: fromPinLabel,
            draggable: Boolean(editable && editing === "from"),
            icon: originIcon(gmaps),
          });
          cleanups.push(() => fromMarker.setMap(null));
          cleanups.push(
            gmaps.event.addListener(fromMarker, "dragend", () => {
              const pos = fromMarker.getPosition();
              if (!pos) return;
              onDragEnd?.("from", { latitude: pos.lat(), longitude: pos.lng() });
            }).remove,
          );
          if (showEndpointLabels) {
            const fromInfo = new gmaps.InfoWindow({
              content: makeLabel(fromPinLabel),
              disableAutoPan: true,
              headerDisabled: true,
              pixelOffset: new gmaps.Size(0, -18),
            });
            fromInfo.open({ map, anchor: fromMarker });
            cleanups.push(() => fromInfo.close());
          }

          if (to && toPoint) {
            const toMarker = new gmaps.Marker({
              map,
              position: { lat: toPoint.latitude, lng: toPoint.longitude },
              title: toPinLabel,
              draggable: Boolean(editable && editing === "to"),
              icon: destIcon,
            });
            cleanups.push(() => toMarker.setMap(null));
            cleanups.push(
              gmaps.event.addListener(toMarker, "dragend", () => {
                const pos = toMarker.getPosition();
                if (!pos) return;
                onDragEnd?.("to", { latitude: pos.lat(), longitude: pos.lng() });
              }).remove,
            );
            if (showEndpointLabels) {
              const toInfo = new gmaps.InfoWindow({
                content: makeLabel(toPinLabel),
                disableAutoPan: true,
                headerDisabled: true,
                pixelOffset: new gmaps.Size(0, -36),
              });
              toInfo.open({ map, anchor: toMarker });
              cleanups.push(() => toInfo.close());
            }

            const pathPts = routePts.map((point) => ({ lat: point.latitude, lng: point.longitude }));

            const casing = new gmaps.Polyline({
              map,
              path: pathPts,
              strokeColor: uberRoute.underlay,
              strokeWeight: uberRoute.casing,
              zIndex: 1,
            });
            const line = new gmaps.Polyline({
              map,
              path: pathPts,
              strokeColor: stroke,
              strokeWeight: uberRoute.width,
              zIndex: 2,
            });
            cleanups.push(() => casing.setMap(null));
            cleanups.push(() => line.setMap(null));

            const bounds = new gmaps.LatLngBounds();
            if (editable) {
              bounds.extend({ lat: fromPoint.latitude, lng: fromPoint.longitude });
              bounds.extend({ lat: toPoint.latitude, lng: toPoint.longitude });
            } else {
              for (const point of pathPts) bounds.extend(point);
            }
            map.fitBounds(bounds, 56);
          } else if (editable) {
            map.setCenter({ lat: fromPoint.latitude, lng: fromPoint.longitude });
            map.setZoom(14);
          }

          cleanups.push(
            gmaps.event.addListener(map, "click", ((event: { latLng?: { lat: () => number; lng: () => number } }) => {
              if (!editable || !onPickCoordinate || !event.latLng) return;
              onPickCoordinate({ latitude: event.latLng.lat(), longitude: event.latLng.lng() });
            }) as (...args: never[]) => void).remove,
          );
        })
        .catch(() => undefined);

      return () => {
        alive = false;
        cleanups.forEach((fn) => {
          try {
            fn();
          } catch {
            /* ignore */
          }
        });
      };
    }

    void loadMapLibre()
      .then((maplibregl) => {
        if (!alive) return;
        const el = host();
        if (!el) return;
        el.innerHTML = "";

        const map = new maplibregl.Map({
          container: el,
          style: BASE_STYLE,
          center: [fromPoint.longitude, fromPoint.latitude],
          zoom: 11,
          attributionControl: true,
        });
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-left");
        cleanups.push(() => map.remove());

        const onLoad = () => {
          applyUberTint(map);

          if (to && toPoint && routePts.length >= 2) {
            const geojson = {
              type: "Feature",
              properties: {},
              geometry: {
                type: "LineString",
                coordinates: routePts.map((point) => [point.longitude, point.latitude]),
              },
            };
            map.addSource("swift-route", { type: "geojson", data: geojson });
            map.addLayer({
              id: "swift-route-casing",
              type: "line",
              source: "swift-route",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: { "line-color": uberRoute.underlay, "line-width": uberRoute.casing },
            });
            map.addLayer({
              id: "swift-route",
              type: "line",
              source: "swift-route",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: { "line-color": stroke, "line-width": uberRoute.width },
            });
          }

          const fromEl = document.createElement("div");
          fromEl.style.cssText = "display:flex;flex-direction:column;align-items:center";
          if (showEndpointLabels) fromEl.appendChild(makeLabel(fromPinLabel));
          fromEl.appendChild(makePin("from"));
          const fromMarker = new maplibregl.Marker({
            element: fromEl,
            draggable: Boolean(editable && editing === "from"),
            anchor: "center",
          })
            .setLngLat([fromPoint.longitude, fromPoint.latitude])
            .addTo(map);
          fromMarker.on("dragend", () => {
            const ll = fromMarker.getLngLat();
            onDragEnd?.("from", { latitude: ll.lat, longitude: ll.lng });
          });
          cleanups.push(() => fromMarker.remove());

          if (to && toPoint) {
            const toEl = document.createElement("div");
            toEl.style.cssText = "display:flex;flex-direction:column;align-items:center";
            if (showEndpointLabels) toEl.appendChild(makeLabel(toPinLabel));
            toEl.appendChild(makePin("to"));
            const toMarker = new maplibregl.Marker({
              element: toEl,
              draggable: Boolean(editable && editing === "to"),
              anchor: "bottom",
            })
              .setLngLat([toPoint.longitude, toPoint.latitude])
              .addTo(map);
            toMarker.on("dragend", () => {
              const ll = toMarker.getLngLat();
              onDragEnd?.("to", { latitude: ll.lat, longitude: ll.lng });
            });
            cleanups.push(() => toMarker.remove());

            const framePts = editable
              ? [fromPoint, toPoint]
              : routePts.length >= 2
                ? routePts
                : [fromPoint, toPoint];
            const lngs = framePts.map((p) => p.longitude);
            const lats = framePts.map((p) => p.latitude);
            map.fitBounds(
              [
                [Math.min(...lngs), Math.min(...lats)],
                [Math.max(...lngs), Math.max(...lats)],
              ],
              { padding: 56, maxZoom: editable ? 15 : 14 },
            );
          } else if (editable) {
            map.setCenter([fromPoint.longitude, fromPoint.latitude]);
            map.setZoom(14);
          }

          const onClick = (event?: { lngLat?: { lng: number; lat: number } }) => {
            if (!editable || !onPickCoordinate || !event?.lngLat) return;
            onPickCoordinate({ latitude: event.lngLat.lat, longitude: event.lngLat.lng });
          };
          map.on("click", onClick);
          cleanups.push(() => map.off("click", onClick));

          const refit = () => {
            map.resize();
            if (to && toPoint) {
              const framePts = editable
                ? [fromPoint, toPoint]
                : routePts.length >= 2
                  ? routePts
                  : [fromPoint, toPoint];
              const lngs = framePts.map((p) => p.longitude);
              const lats = framePts.map((p) => p.latitude);
              map.fitBounds(
                [
                  [Math.min(...lngs), Math.min(...lats)],
                  [Math.max(...lngs), Math.max(...lats)],
                ],
                { padding: 56, maxZoom: editable ? 15 : 14 },
              );
            } else if (editable) {
              map.setCenter([fromPoint.longitude, fromPoint.latitude]);
              map.setZoom(14);
            }
          };
          requestAnimationFrame(refit);
          setTimeout(refit, 160);
          setTimeout(refit, 480);
        };

        map.on("load", onLoad);
      })
      .catch(() => undefined);

    return () => {
      alive = false;
      cleanups.forEach((fn) => {
        try {
          fn();
        } catch {
          /* ignore */
        }
      });
    };
  }, [
    containerId,
    editable,
    editing,
    from,
    fromPoint.latitude,
    fromPoint.longitude,
    onDragEnd,
    onPickCoordinate,
    showEndpointLabels,
    stroke,
    to,
    toPoint?.latitude,
    toPoint?.longitude,
    useGoogle,
    lineKey,
    fromPinLabel,
    toPinLabel,
  ]);

  return (
    <MapChrome height={height} framed={framed} bleed={bleed} caption={caption} captionInset={captionInset}>
      <View style={styles.fill}>
        {createElement("div", {
          id: containerId,
          style: {
            position: "absolute",
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            width: "100%",
            height: "100%",
            background: "#DDE2E3",
          },
        })}
      </View>
    </MapChrome>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
    position: "relative",
  },
});
