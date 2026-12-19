import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import Svg, { Path, Rect } from "react-native-svg";
import type { City } from "../data/places";
import { fetchRoadRoute } from "../lib/roadRoute";
import { fonts } from "../theme";
import { Text } from "./Text";
import { MapChrome } from "./MapChrome";
import { routeCoordinates, type LatLng, type MapDriverPin, type RouteMapProps } from "./mapGeometry";
import { uberMapStyle, uberRoute } from "./uberMapStyle";

const southAfrica = {
  latitude: -28.7,
  longitude: 24.8,
  latitudeDelta: 15.5,
  longitudeDelta: 14,
};

export function RouteMap({
  from,
  to,
  fromCoordinate,
  toCoordinate,
  height,
  framed,
  bleed = false,
  cities = [],
  onSelectCity,
  caption,
  captionInset,
  movable = false,
  editable = false,
  editing = null,
  onPickCoordinate,
  onDragEnd,
  showUserLocation = false,
  routeProgress,
  showEndpointLabels = true,
  drivers = [],
  onSelectDriver,
  path = null,
  fromLabel = null,
  toLabel = null,
}: RouteMapProps) {
  const mapRef = useRef<MapView>(null);
  const [track, setTrack] = useState(true);
  const [fetchedLine, setFetchedLine] = useState<LatLng[]>([]);
  const same = Boolean(to && to.province === from.province);
  const stroke = same ? uberRoute.invalid : uberRoute.valid;
  const fromPoint = fromCoordinate ?? { latitude: from.lat, longitude: from.lng };
  const toPoint = to ? toCoordinate ?? { latitude: to.lat, longitude: to.lng } : null;

  useEffect(() => {
    if (path && path.length >= 2) {
      setFetchedLine([...path]);
      return;
    }
    if (!to || !toPoint) {
      setFetchedLine([]);
      return;
    }
    let alive = true;
    const controller = new AbortController();
    void fetchRoadRoute(fromPoint, toPoint, { signal: controller.signal }).then((route) => {
      if (!alive) return;
      setFetchedLine(route.coordinates);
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

  const line = useMemo(() => {
    if (fetchedLine.length >= 2) return fetchedLine;
    if (!to || !toPoint) return [];
    return routeCoordinates(
      { ...from, lat: fromPoint.latitude, lng: fromPoint.longitude },
      { ...to, lat: toPoint.latitude, lng: toPoint.longitude },
      48,
    );
  }, [fetchedLine, from, fromPoint.latitude, fromPoint.longitude, to, toPoint]);
  const pins = useMemo(
    () => uniqueCities(cities.length > 0 ? cities : to ? [from, to] : [from]),
    [cities, from, to],
  );

  const traveled = useMemo(() => {
    if (!line.length || routeProgress == null) return [];
    const t = Math.min(1, Math.max(0, routeProgress));
    const count = Math.max(2, Math.floor(line.length * t));
    return line.slice(0, count);
  }, [line, routeProgress]);

  const remaining = useMemo(() => {
    if (!line.length || routeProgress == null) return line;
    const t = Math.min(1, Math.max(0, routeProgress));
    const start = Math.max(0, Math.floor(line.length * t) - 1);
    return line.slice(start);
  }, [line, routeProgress]);

  const fit = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    // While placing addresses, frame the pins — not the whole interprovincial road.
    const focus = editable
      ? [fromPoint, ...(toPoint ? [toPoint] : [])]
      : [
          fromPoint,
          ...(toPoint ? [toPoint] : []),
          ...drivers.map((driver) => ({ latitude: driver.latitude, longitude: driver.longitude })),
          ...(line.length > 2
            ? [line[Math.floor(line.length / 2)], line[Math.floor(line.length * 0.25)], line[Math.floor(line.length * 0.75)]]
            : []),
        ];
    if (focus.length < 2) {
      const point = focus[0] ?? fromPoint;
      map.animateToRegion(
        {
          latitude: point.latitude,
          longitude: point.longitude,
          latitudeDelta: editable ? 0.045 : 5.5,
          longitudeDelta: editable ? 0.045 : 5.5,
        },
        280,
      );
      return;
    }
    map.fitToCoordinates(focus, {
      edgePadding: {
        top: caption ? 96 : bleed ? 48 : 56,
        right: 40,
        bottom: bleed ? 48 : 56,
        left: 40,
      },
      animated: true,
    });
  }, [bleed, caption, drivers, editable, fromPoint, line, toPoint]);

  const driverFingerprint = drivers
    .map((driver) => `${driver.id}:${driver.latitude.toFixed(4)},${driver.longitude.toFixed(4)}`)
    .join("|");
  const pinFingerprint = `${fromPoint.latitude.toFixed(5)},${fromPoint.longitude.toFixed(5)}|${toPoint ? `${toPoint.latitude.toFixed(5)},${toPoint.longitude.toFixed(5)}` : ""}`;
  const lineFingerprint = `${line.length}:${line[0]?.latitude.toFixed(4) ?? ""}:${line[line.length - 1]?.longitude.toFixed(4) ?? ""}`;

  useEffect(() => {
    setTrack(true);
    const paint = setTimeout(() => setTrack(false), 900);
    const frame = setTimeout(fit, 40);
    return () => {
      clearTimeout(paint);
      clearTimeout(frame);
    };
  }, [fit, driverFingerprint, pinFingerprint, lineFingerprint]);

  return (
    <MapChrome height={height} framed={framed} bleed={bleed} caption={caption} captionInset={captionInset}>
      <View style={styles.mapClip}>
      <MapView
        ref={mapRef}
        style={styles.mapSurface}
        provider={PROVIDER_GOOGLE}
        initialRegion={southAfrica}
        customMapStyle={uberMapStyle}
        userInterfaceStyle="light"
        scrollEnabled={movable || editable}
        zoomEnabled={movable || editable}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        showsCompass={false}
        showsPointsOfInterests={false}
        showsBuildings={false}
        showsTraffic={false}
        showsIndoors={false}
        showsUserLocation={showUserLocation}
        showsMyLocationButton={false}
        onMapReady={fit}
        onPress={(event) => {
          if (!editable || !editing || !onPickCoordinate) return;
          onPickCoordinate(event.nativeEvent.coordinate);
        }}
      >
        {line.length > 0 ? (
          <>
            <Polyline
              coordinates={line}
              strokeColor={uberRoute.underlay}
              strokeWidth={uberRoute.casing}
              lineCap="round"
              lineJoin="round"
            />
            {traveled.length > 1 ? (
              <Polyline
                coordinates={traveled}
                strokeColor={uberRoute.traveled}
                strokeWidth={uberRoute.width}
                lineCap="round"
                lineJoin="round"
              />
            ) : null}
            <Polyline
              coordinates={remaining.length > 1 ? remaining : line}
              strokeColor={stroke}
              strokeWidth={uberRoute.width}
              lineCap="round"
              lineJoin="round"
            />
          </>
        ) : null}

        {pins.map((city) => {
          const isOrigin = city.id === from.id;
          const isDestination = city.id === to?.id;
          if (isOrigin || isDestination) return null;
          return <CityPin key={city.id} city={city} track={track} onPress={onSelectCity} />;
        })}

        <EndpointPin
          city={from}
          coordinate={fromPoint}
          label={fromLabel}
          role="origin"
          track={track}
          editable={editable && (editing === "from" || editing == null)}
          highlighted={editing === "from"}
          showLabel={showEndpointLabels}
          onPress={() => {
            if (editable && editing === "from") return;
            onSelectCity?.(from.id);
          }}
          onDragEnd={onDragEnd}
        />
        {to && toPoint ? (
          <EndpointPin
            city={to}
            coordinate={toPoint}
            label={toLabel}
            role="destination"
            track={track}
            editable={editable && (editing === "to" || editing == null)}
            highlighted={editing === "to"}
            showLabel={showEndpointLabels}
            onPress={() => {
              if (editable && editing === "to") return;
              onSelectCity?.(to.id);
            }}
            onDragEnd={onDragEnd}
          />
        ) : null}

        {drivers.map((driver) => (
          <DriverPin key={driver.id} driver={driver} track={track} onPress={onSelectDriver} />
        ))}
      </MapView>
      </View>
    </MapChrome>
  );
}

function uniqueCities(list: readonly City[]) {
  const seen = new Set<string>();
  return list.filter((city) => {
    if (seen.has(city.id)) return false;
    seen.add(city.id);
    return true;
  });
}

function shortPinLabel(value: string | null | undefined, fallback: string) {
  const raw = (value ?? "").trim() || fallback;
  const first = raw.split(",")[0]?.trim() || raw;
  return first.length > 28 ? `${first.slice(0, 27)}…` : first;
}

function EndpointPin({
  city,
  coordinate,
  label,
  role,
  track,
  editable,
  highlighted,
  showLabel,
  onPress,
  onDragEnd,
}: {
  city: City;
  coordinate: { latitude: number; longitude: number };
  label?: string | null;
  role: "origin" | "destination";
  track: boolean;
  editable: boolean;
  highlighted: boolean;
  showLabel: boolean;
  onPress?: () => void;
  onDragEnd?: RouteMapProps["onDragEnd"];
}) {
  const title = shortPinLabel(label, city.name);
  return (
    <Marker
      coordinate={coordinate}
      anchor={{ x: 0.5, y: role === "destination" ? 1 : 0.5 }}
      tracksViewChanges={track || highlighted || editable}
      title={title}
      description={`${city.province}${editable ? " · drag to set point" : ""}`}
      draggable={editable}
      onPress={onPress}
      onDragEnd={(event) => onDragEnd?.(role === "origin" ? "from" : "to", event.nativeEvent.coordinate)}
    >
      <View style={styles.endpointWrap}>
        {showLabel ? (
          <View style={styles.labelChip}>
            <Text style={styles.labelChipText} numberOfLines={1}>
              {title}
            </Text>
          </View>
        ) : null}
        {role === "origin" ? (
          <View style={[styles.originOuter, highlighted && styles.highlight]}>
            <View style={styles.originInner} />
          </View>
        ) : (
          <View style={styles.destinationWrap}>
            <View style={[styles.destinationBody, highlighted && styles.highlight]}>
              <View style={styles.destinationCore} />
            </View>
            <View style={styles.destinationPoint} />
            <View style={styles.destinationShadow} />
          </View>
        )}
      </View>
    </Marker>
  );
}

function CityPin({
  city,
  track,
  onPress,
}: {
  city: City;
  track: boolean;
  onPress?: (id: string) => void;
}) {
  return (
    <Marker
      coordinate={{ latitude: city.lat, longitude: city.lng }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={track}
      title={city.name}
      description={city.province}
      onPress={() => onPress?.(city.id)}
    >
      <View style={styles.other} />
    </Marker>
  );
}

function DriverPin({
  driver,
  track,
  onPress,
}: {
  driver: MapDriverPin;
  track: boolean;
  onPress?: (id: string) => void;
}) {
  const rotation = driver.heading != null && driver.heading >= 0 ? driver.heading : 0;
  return (
    <Marker
      coordinate={{ latitude: driver.latitude, longitude: driver.longitude }}
      anchor={{ x: 0.5, y: 0.5 }}
      tracksViewChanges={track}
      title={driver.name}
      description={`★ ${driver.rating.toFixed(1)}`}
      onPress={() => onPress?.(driver.id)}
      flat
      rotation={Platform.OS === "android" ? rotation : 0}
    >
      <View style={styles.driverWrap}>
        {driver.etaLabel ? (
          <View style={styles.etaChip}>
            <Text style={styles.etaChipText}>{driver.etaLabel}</Text>
          </View>
        ) : null}
        <View style={{ transform: [{ rotate: `${Platform.OS === "ios" ? rotation : 0}deg` }] }}>
          <CarGlyph />
        </View>
      </View>
    </Marker>
  );
}

function CarGlyph() {
  return (
    <View style={styles.carShadow}>
      <Svg width={28} height={28} viewBox="0 0 28 28">
        <Path
          d="M8.2 19.2c-.9 0-1.6.7-1.6 1.6s.7 1.6 1.6 1.6 1.6-.7 1.6-1.6-.7-1.6-1.6-1.6zm11.6 0c-.9 0-1.6.7-1.6 1.6s.7 1.6 1.6 1.6 1.6-.7 1.6-1.6-.7-1.6-1.6-1.6z"
          fill="#000000"
        />
        <Path
          d="M23.2 12.4l-1.5-4.1A2.4 2.4 0 0 0 19.4 7H8.6c-1 0-1.9.6-2.3 1.5l-1.7 4C3.7 12.8 3 13.8 3 15v3.2c0 .7.5 1.2 1.2 1.2h1.1c.2-1.4 1.4-2.4 2.9-2.4s2.7 1 2.9 2.4h6.2c.2-1.4 1.4-2.4 2.9-2.4s2.7 1 2.9 2.4h.7c.7 0 1.2-.5 1.2-1.2V15c0-1.1-.5-2.1-1.4-2.6z"
          fill="#000000"
        />
        <Rect x={7.2} y={9.1} width={13.6} height={3.2} rx={0.8} fill="#FFFFFF" opacity={0.92} />
        <Path d="M14 5.2 L15.4 7.4 L12.6 7.4 Z" fill="#FFFFFF" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  mapClip: {
    flex: 1,
    overflow: "hidden",
  },
  mapSurface: {
    position: "absolute",
    // Push Google logo / attribution past the clipped edge.
    top: 0,
    left: -12,
    right: -12,
    bottom: -36,
  },
  endpointWrap: {
    alignItems: "center",
  },

  labelChip: {
    backgroundColor: "#FFFFFF",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 6,
    maxWidth: 120,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.18,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 3 },
      default: {},
    }),
  },
  labelChipText: {
    color: "#000000",
    fontFamily: fonts.bodySemi,
    fontSize: 11,
  },
  originOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.14)",
  },
  originInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#000000",
  },
  destinationWrap: {
    alignItems: "center",
    width: 32,
  },
  destinationBody: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#000000",
    alignItems: "center",
    justifyContent: "center",
  },
  destinationCore: {
    width: 8,
    height: 8,
    borderRadius: 2,
    backgroundColor: "#FFFFFF",
  },
  destinationPoint: {
    width: 0,
    height: 0,
    marginTop: -2,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 9,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderTopColor: "#000000",
  },
  destinationShadow: {
    marginTop: 2,
    width: 18,
    height: 4,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.22)",
  },
  highlight: {
    borderWidth: 2,
    borderColor: "#0A47FF",
  },
  other: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#9E9E9E",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  driverWrap: {
    alignItems: "center",
  },
  etaChip: {
    backgroundColor: "#000000",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    marginBottom: 4,
  },
  etaChipText: {
    color: "#FFFFFF",
    fontFamily: fonts.bodySemi,
    fontSize: 11,
  },
  carShadow: {
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.28,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
});
