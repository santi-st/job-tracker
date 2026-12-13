"use client";

import MuiDialog from "@mui/material/Dialog";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import type { ReactNode } from "react";

type Props = {
  title: string;
  open: boolean;
  /** The User asked to leave: Escape, or a click outside. */
  onClose: () => void;
  children: ReactNode;
};

/**
 * A modal dialog, named by its title. MUI keeps the focus inside while it's open and gives
 * it back to what opened it. The children are built on opening and thrown away on closing,
 * so their state always starts fresh. No fade: the content may change as it closes.
 */
export function Dialog({ title, open, onClose, children }: Props) {
  return (
    <MuiDialog open={open} onClose={onClose} fullWidth maxWidth="xs" transitionDuration={0}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>{children}</DialogContent>
    </MuiDialog>
  );
}
