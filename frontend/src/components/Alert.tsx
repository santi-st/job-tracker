"use client";

import MuiAlert from "@mui/material/Alert";
import type { ReactNode } from "react";

import { focusOnMount } from "./focus-on-mount";

/**
 * An error message that screen readers announce (role="alert", MUI's default for an
 * Alert) and that takes the focus, so a keyboard User lands on it. To announce a new
 * error, unmount it first (the forms hide it while they're being sent). A Client
 * Component: the focus ref is a function.
 */
export function Alert({ children }: { children: ReactNode }) {
  return (
    <MuiAlert severity="error" tabIndex={-1} ref={focusOnMount}>
      {children}
    </MuiAlert>
  );
}
