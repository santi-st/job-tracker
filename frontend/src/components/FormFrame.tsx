"use client";

import Box from "@mui/material/Box";
import { Fragment, type ReactNode } from "react";

import { Alert } from "./Alert";

type Props = {
  /** What useActionState returned: the form's action, and whether it's running. */
  action: (form: FormData) => void;
  pending: boolean;
  /** What went wrong with the form as a whole. */
  error: string | null;
  /** How many times it was answered without leaving the form. */
  attempt: number;
  maxWidth?: number;
  buttons: ReactNode;
  /** The fields. */
  children: ReactNode;
};

/** What every form shares: the error on top, then the fields, then the buttons. */
export function FormFrame(props: Props) {
  const { action, pending, error, attempt, maxWidth, buttons, children } = props;
  return (
    <Box
      component="form"
      action={action}
      sx={{ display: "flex", flexDirection: "column", gap: 2, width: "100%", maxWidth }}
    >
      {/* Hidden while sending, so a repeated error mounts again and is announced again. */}
      {error && !pending && <Alert>{error}</Alert>}
      {/* A new key per attempt builds the fields again: they start from what was typed
          (React empties a form after its action) and the first wrong one is mounted, so it
          takes the focus, with no useEffect. */}
      <Fragment key={attempt}>{children}</Fragment>
      {buttons}
    </Box>
  );
}
