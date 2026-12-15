"use client";

import Box from "@mui/material/Box";
import { Fragment, type ReactNode } from "react";

import { Alert } from "./Alert";
import { Button, LinkButton } from "./Button";

type Props = {
  /** What useActionState returned: the form's action, and whether it's running. */
  action: (form: FormData) => void;
  pending: boolean;
  /** What went wrong with the form as a whole. */
  error: string | null;
  /** How many times it failed. */
  attempt: number;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
  /** The fields. */
  children: ReactNode;
};

/** A form's frame, the same for all of them: the error on top, and Submit and Cancel below. */
export function FormShell(props: Props) {
  const { action, pending, error, attempt, submitLabel, pendingLabel, cancelHref } = props;
  return (
    <Box
      component="form"
      action={action}
      sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: 480 }}
    >
      {/* Hidden while sending, so a repeated error mounts again and is announced again. */}
      {error && !pending && <Alert>{error}</Alert>}
      {/* A new key per failed attempt builds the fields again: they start from what was
          typed (React empties a form after its action) and the first wrong one is mounted,
          so it takes the focus, with no useEffect. */}
      <Fragment key={attempt}>{props.children}</Fragment>
      <Button type="submit" disabled={pending}>
        {pending ? pendingLabel : submitLabel}
      </Button>
      <LinkButton href={cancelHref} variant="secondary">
        Cancel
      </LinkButton>
    </Box>
  );
}
