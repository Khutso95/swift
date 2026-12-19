import { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { colors, fonts } from "../theme";
import { Text } from "./Text";

export function RiseIn({
  delay = 0,
  children,
  style,
}: {
  delay?: number;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const anim = Animated.timing(value, {
      toValue: 1,
      delay,
      duration: 420,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [delay, value]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: value,
          transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function PulseDot({ color = colors.ink }: { color?: string }) {
  const value = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [value]);

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          backgroundColor: color,
          opacity: value.interpolate({ inputRange: [0, 1], outputRange: [0.35, 1] }),
          transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.2] }) }],
        },
      ]}
    />
  );
}

export function LookingRadar({
  label = "Looking for a driver",
  hint,
}: {
  label?: string;
  hint?: string;
}) {
  const ring = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(ring, { toValue: 1, duration: 1700, useNativeDriver: true }),
    );
    loop.start();
    return () => loop.stop();
  }, [ring]);

  return (
    <View style={styles.radar}>
      <View style={styles.radarStage}>
        <Animated.View
          style={[
            styles.ring,
            {
              opacity: ring.interpolate({ inputRange: [0, 0.65, 1], outputRange: [0.55, 0.12, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1.55] }) }],
            },
          ]}
        />
        <View style={styles.core} />
      </View>
      <Text style={styles.radarLabel}>{label}</Text>
      {hint ? <Text style={styles.radarHint}>{hint}</Text> : null}
    </View>
  );
}

type CorridorStop = { city: string; meta: string };

export function CorridorMark({ routes }: { routes: [CorridorStop, CorridorStop][] }) {
  const [index, setIndex] = useState(0);
  const fade = useRef(new Animated.Value(1)).current;
  const travel = useRef(new Animated.Value(0)).current;
  const route = routes[index] ?? routes[0];

  useEffect(() => {
    const move = Animated.loop(
      Animated.sequence([
        Animated.timing(travel, { toValue: 1, duration: 1500, useNativeDriver: true }),
        Animated.timing(travel, { toValue: 0, duration: 1, useNativeDriver: true }),
      ]),
    );
    move.start();
    return () => move.stop();
  }, [travel]);

  useEffect(() => {
    if (routes.length < 2) return;
    const timer = setInterval(() => {
      Animated.timing(fade, { toValue: 0, duration: 180, useNativeDriver: true }).start(({ finished }) => {
        if (!finished) return;
        setIndex((current) => (current + 1) % routes.length);
        Animated.timing(fade, { toValue: 1, duration: 240, useNativeDriver: true }).start();
      });
    }, 2800);
    return () => clearInterval(timer);
  }, [fade, routes.length]);

  if (!route) return null;

  return (
    <Animated.View style={{ opacity: fade }}>
      <StopRow stop={route[0]} filled />
      <View style={styles.track}>
        <View style={styles.trackLine} />
        <Animated.View
          style={[
            styles.traveler,
            {
              transform: [{ translateY: travel.interpolate({ inputRange: [0, 1], outputRange: [0, 22] }) }],
            },
          ]}
        />
      </View>
      <StopRow stop={route[1]} />
    </Animated.View>
  );
}

function StopRow({ stop, filled }: { stop: CorridorStop; filled?: boolean }) {
  return (
    <View style={styles.row}>
      <View style={filled ? styles.filled : styles.open} />
      <View>
        <Text style={styles.city}>{stop.city}</Text>
        <Text style={styles.meta}>{stop.meta}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  radar: {
    alignItems: "center",
    paddingVertical: 18,
  },
  radarStage: {
    width: 112,
    height: 112,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 2,
    borderColor: colors.ink,
  },
  core: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.ink,
  },
  radarLabel: {
    fontFamily: fonts.bodySemi,
    fontSize: 18,
    marginTop: 4,
  },
  radarHint: {
    color: colors.mute,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 12,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  track: {
    height: 28,
    marginLeft: 4,
    justifyContent: "center",
  },
  trackLine: {
    width: 2,
    height: 28,
    backgroundColor: colors.line,
  },
  traveler: {
    position: "absolute",
    left: -3,
    top: 0,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.ink,
  },
  filled: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.ink,
  },
  open: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    borderColor: colors.ink,
  },
  city: {
    fontFamily: fonts.bodySemi,
    fontSize: 17,
  },
  meta: {
    color: colors.mute,
    fontSize: 13,
    marginTop: 1,
  },
});
