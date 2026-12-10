import { createTheme } from "@mui/material/styles";

import { colors, text, touchTarget } from "./tokens";

const px = (value: number) => `${value}px`;

/**
 * The MUI theme, from the design tokens. Real colors, not var(--color-…): MUI derives
 * hover, focus and disabled shades from them, which it can't do from a variable.
 * cssVariables: true makes MUI emit its values as CSS variables (--mui-palette-…), so
 * the styles don't depend on which theme object the JavaScript has.
 */
export const theme = createTheme({
  cssVariables: true,
  palette: {
    primary: { main: colors.primary, contrastText: colors.onPrimary },
    error: { main: colors.danger },
    background: { default: colors.background, paper: colors.surface },
    text: { primary: colors.text, secondary: colors.muted },
    divider: colors.divider,
  },
  shape: { borderRadius: 8 },
  typography: {
    // next/font loads Inter and exposes it as this variable (see app/layout.tsx).
    fontFamily: "var(--font-inter), system-ui, sans-serif",
    fontSize: text.body.size,
    h1: { fontSize: px(text.title.size), lineHeight: px(text.title.line), fontWeight: 700 },
    h2: { fontSize: px(text.heading.size), lineHeight: px(text.heading.line), fontWeight: 600 },
    body1: { fontSize: px(text.body.size), lineHeight: px(text.body.line) },
    body2: { fontSize: px(text.label.size), lineHeight: px(text.label.line) },
    button: { textTransform: "none", fontWeight: 600 },
  },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { minHeight: touchTarget } },
    },
  },
});
