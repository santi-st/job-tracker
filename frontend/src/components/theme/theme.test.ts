import { describe, expect, it } from "vitest";

import { tokenCssVariables } from "./css-variables";
import { theme } from "./theme";
import { colors, touchTarget } from "./tokens";

describe("theme", () => {
  it("takes its palette from the design tokens", () => {
    expect(theme.palette.primary.main).toBe(colors.primary);
    expect(theme.palette.primary.contrastText).toBe(colors.onPrimary);
    expect(theme.palette.error.main).toBe(colors.danger);
    expect(theme.palette.background.default).toBe(colors.background);
    expect(theme.palette.background.paper).toBe(colors.surface);
    expect(theme.palette.text.primary).toBe(colors.text);
    expect(theme.palette.text.secondary).toBe(colors.muted);
    expect(theme.palette.divider).toBe(colors.divider);
  });

  it("uses Inter, loaded by next/font", () => {
    expect(theme.typography.fontFamily).toMatch(/^var\(--font-inter\)/);
  });

  it("keeps buttons at the touch target height", () => {
    const button = theme.components?.MuiButton?.styleOverrides?.root;
    expect(button).toMatchObject({ minHeight: touchTarget });
  });
});

describe("tokenCssVariables", () => {
  it("names the colors as the CSS Modules already use them", () => {
    const variables = tokenCssVariables();

    expect(variables["--color-primary"]).toBe(colors.primary);
    expect(variables["--color-on-primary"]).toBe(colors.onPrimary);
    expect(variables["--color-violet-soft"]).toBe(colors.violetSoft);
  });

  it("includes the text sizes and the touch target, in pixels", () => {
    const variables = tokenCssVariables();

    expect(variables["--text-title-size"]).toBe("24px");
    expect(variables["--text-label-line"]).toBe("20px");
    expect(variables["--touch-target"]).toBe("48px");
  });
});
