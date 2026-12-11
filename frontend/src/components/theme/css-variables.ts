import { colors, text, touchTarget } from "./tokens";

const kebab = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/**
 * The tokens as CSS custom properties (--color-primary, --text-title-size, …), for the CSS
 * Modules. Generated from the same object as the MUI theme, so the two can't drift apart.
 */
export function tokenCssVariables(): Record<string, string> {
  return {
    ...Object.fromEntries(
      Object.entries(colors).map(([name, value]) => [`--color-${kebab(name)}`, value]),
    ),
    ...Object.fromEntries(
      Object.entries(text).flatMap(([name, { size, line }]) => [
        [`--text-${name}-size`, `${size}px`],
        [`--text-${name}-line`, `${line}px`],
      ]),
    ),
    "--touch-target": `${touchTarget}px`,
  };
}
