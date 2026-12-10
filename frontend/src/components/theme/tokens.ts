/**
 * Design tokens from design/figma-plugin/src/tokens.ts, the single source in this app: the
 * MUI theme is built from them, and so are the CSS variables the CSS Modules use. Every
 * text/background pair was checked there for WCAG AA contrast (4.5:1): change colors
 * there first.
 */
export const colors = {
  background: "#f6f7f9",
  surface: "#ffffff",
  text: "#17202e",
  muted: "#526070",
  border: "#7a8797",
  divider: "#d9dee5",
  primary: "#1f5fbf",
  onPrimary: "#ffffff",
  focus: "#17202e",
  danger: "#b3261e",
  dangerSoft: "#fdecea",
  blueSoft: "#e3eefc",
  blueText: "#174a96",
  violetSoft: "#efe8fb",
  violetText: "#5b2c9f",
  amberSoft: "#fff1d6",
  amberText: "#7a4b00",
  greenSoft: "#dff3e6",
  greenText: "#17613a",
  redText: "#96201a",
  graySoft: "#e9ecf0",
  grayText: "#44505e",
} as const;

/** Font size and line height, in pixels. */
export const text = {
  title: { size: 24, line: 32 },
  heading: { size: 18, line: 26 },
  body: { size: 16, line: 24 },
  label: { size: 14, line: 20 },
} as const;

/** Buttons and fields are at least this tall, in pixels (above the 44 px minimum). */
export const touchTarget = 48;
