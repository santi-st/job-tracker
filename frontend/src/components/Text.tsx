import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

import { focusOnMount as focusRef } from "./focus-on-mount";

// Our text styles, mapped to the theme's typography (built from the design tokens).
const VARIANTS = {
  title: { variant: "h1", component: "h1" },
  heading: { variant: "h2", component: "h2" },
  body: { variant: "body1", component: "p" },
  label: { variant: "body2", component: "p" },
} as const;

type Props = {
  variant?: keyof typeof VARIANTS;
  /** The element, when it isn't the variant's own (a <span> inside a line, an <h3>…). */
  component?: "h1" | "h2" | "h3" | "p" | "span";
  /** Secondary text: the design's muted color, still AA on the surface. */
  muted?: boolean;
  strong?: boolean;
  /** For aria-labelledby: a section named by its heading. */
  id?: string;
  /** Takes the focus when it appears. Only from a Client Component: the ref is a function. */
  focusOnMount?: boolean;
  children: ReactNode;
};

/** Text in the design's styles. Headings are real headings, so pages keep their outline. */
export function Text({
  variant = "body",
  component,
  muted = false,
  strong = false,
  id,
  focusOnMount = false,
  children,
}: Props) {
  const style = VARIANTS[variant];
  return (
    <Typography
      id={id}
      {...(focusOnMount && { ref: focusRef, tabIndex: -1 })}
      variant={style.variant}
      component={component ?? style.component}
      sx={{ color: muted ? "text.secondary" : undefined, fontWeight: strong ? 600 : undefined }}
    >
      {children}
    </Typography>
  );
}
