/**
 * CSS-like design tokens for Swift.
 * Think: :root { --color-ink: #000; --space-4: 16px; }
 */
export const colors = {
  // Surfaces — same navy as the sign-up screen
  night: "#07111F",
  nightRaised: "#152033",
  paper: "#07111F",
  paperDeep: "#1A2740",
  card: "#121C2F",
  // Text
  ink: "#FFFFFF",
  inkSoft: "#D5DEEA",
  mute: "#93A4BA",
  paperMute: "#93A4BA",
  // Lines / chrome
  line: "#2A3C56",
  // Brand / status
  amber: "#FFFFFF",
  amberDeep: "#D5DEEA",
  amberSoft: "#1A2740",
  clay: "#FB7185",
  claySoft: "#3F1D28",
  pine: "#34D399",
  pineSoft: "#12352C",
  // White sign-up button, navy label, blue accent
  primary: "#FFFFFF",
  primaryText: "#07111F",
  danger: "#FB7185",
  success: "#34D399",
  focus: "#3B82F6",
};

export const space = {
  1: 4,
  2: 8,
  3: 12,
  4: 16,
  5: 20,
  6: 24,
  7: 32,
  8: 40,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
};

export const type = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  h2: 28,
  h1: 34,
  hero: 42,
};

export const shadow = {
  card: {
    shadowColor: "#000000",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
  sheet: {
    shadowColor: "#000000",
    shadowOpacity: 0.12,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -4 },
    elevation: 8,
  },
};

export const fonts = {
  display: "Outfit_600SemiBold",
  serif: "Fraunces_600SemiBold",
  italic: "Outfit_500Medium",
  body: "Outfit_400Regular",
  bodyMedium: "Outfit_500Medium",
  bodySemi: "Outfit_600SemiBold",
};
