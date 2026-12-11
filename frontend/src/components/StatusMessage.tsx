"use client";

import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

import { focusOnMount } from "./focus-on-mount";

type Props = {
  title: string;
  text: string;
  action?: ReactNode;
  /** An error is announced and takes the focus; an empty state stays quiet. */
  isError?: boolean;
};

/**
 * A panel that replaces content that isn't there: empty, no results, or failed to load.
 * A Client Component because of the focus ref (a function); `action` can still be
 * anything a Server Component renders.
 */
export function StatusMessage({ title, text, action, isError = false }: Props) {
  const errorProps = isError ? { role: "alert", tabIndex: -1, ref: focusOnMount } : {};
  return (
    <Paper
      component="section"
      variant="outlined"
      sx={{
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        gap: 1,
        px: 2,
        py: 3,
        borderRadius: 3,
      }}
      {...errorProps}
    >
      <Typography variant="h2">{title}</Typography>
      <Typography color="text.secondary">{text}</Typography>
      {action}
    </Paper>
  );
}
