"use client";

import MuiButton from "@mui/material/Button";
import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

// A Client Component file because LinkButton hands Next's Link (a function) to MUI: a
// function can't travel from a Server Component to a Client Component as a prop, so the
// handing over has to happen on this side. Server Components can still render both.

type Variant = "primary" | "secondary" | "ghost" | "danger";

const MUI_STYLE = {
  primary: { variant: "contained" },
  secondary: { variant: "outlined" },
  ghost: { variant: "text" },
  // For what can't be undone.
  danger: { variant: "outlined", color: "error" },
} as const;

// HTML's `color` is any string; MUI's is a palette name. Ours come from the theme.
type ButtonProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> & { variant?: Variant };

export function Button({ variant = "primary", ...button }: ButtonProps) {
  return <MuiButton {...MUI_STYLE[variant]} {...button} />;
}

// Only string hrefs: Next's Link also takes URL objects, MUI's typing doesn't.
type LinkButtonProps = Omit<ComponentProps<typeof Link>, "color" | "href"> & {
  href: string;
  variant?: Variant;
};

/** Navigation that looks like a button. It's still a link: it goes somewhere, it doesn't act. */
export function LinkButton({ variant = "ghost", ...link }: LinkButtonProps) {
  return <MuiButton component={Link} {...MUI_STYLE[variant]} {...link} />;
}
