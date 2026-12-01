// Design tokens. They become Figma color variables, so a color changes in one place.
// preview/preview.mjs checks that every text reaches the WCAG AA contrast (4.5:1).
export const COLORS = {
  background: "#F6F7F9",
  surface: "#FFFFFF",
  text: "#17202E",
  muted: "#526070",
  border: "#7A8797",
  divider: "#D9DEE5",
  primary: "#1F5FBF",
  onPrimary: "#FFFFFF",
  focus: "#17202E",
  danger: "#B3261E",
  dangerSoft: "#FDECEA",
  blueSoft: "#E3EEFC",
  blueText: "#174A96",
  violetSoft: "#EFE8FB",
  violetText: "#5B2C9F",
  amberSoft: "#FFF1D6",
  amberText: "#7A4B00",
  greenSoft: "#DFF3E6",
  greenText: "#17613A",
  redText: "#96201A",
  graySoft: "#E9ECF0",
  grayText: "#44505E",
} as const;

export type Color = keyof typeof COLORS;

export const TYPE = {
  title: { size: 24, line: 32, style: "Bold" },
  heading: { size: 18, line: 26, style: "Semi Bold" },
  body: { size: 16, line: 24, style: "Regular" },
  strong: { size: 16, line: 24, style: "Semi Bold" },
  label: { size: 14, line: 20, style: "Medium" },
  small: { size: 14, line: 20, style: "Regular" },
} as const;

export type TextStyleName = keyof typeof TYPE;

export const TOUCH_TARGET = 48; // Above the 44 px minimum.
export const MOBILE = { width: 390, height: 844 };
export const DESKTOP = { width: 1280, height: 800 };
