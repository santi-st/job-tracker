"use client";

import { useActionState, useState } from "react";

import { Alert } from "./Alert";
import { Button } from "./Button";
import { Dialog } from "./Dialog";
import { Stack } from "./Stack";
import { Text } from "./Text";

type Props = {
  /** The question. */
  title: string;
  /** What is lost. */
  warning: string;
  /** Names the button when "Delete" alone doesn't say what: one per item of a list. */
  buttonLabel?: string;
  /** Returns why it failed. Once it's deleted, the page changes and this goes with it. */
  action: (error: string | null) => Promise<string | null>;
};

/** A Delete button that asks first (wireframe 3.4). */
export function ConfirmDelete({ title, warning, buttonLabel, action }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button type="button" variant="danger" aria-label={buttonLabel} onClick={() => setOpen(true)}>
        Delete
      </Button>
      <Dialog title={title} open={open} onClose={close}>
        <Confirmation warning={warning} action={action} onKeep={close} />
      </Dialog>
    </>
  );
}

function Confirmation({
  warning,
  action,
  onKeep,
}: Pick<Props, "warning" | "action"> & { onKeep: () => void }) {
  const [error, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction}>
      <Stack>
        {/* Hidden while sending, so a repeated error mounts again and is announced again. */}
        {error && !pending && <Alert>{error}</Alert>}
        <Text>{warning}</Text>
        {/* The safe option gets the focus: a hasty Enter must not delete anything. */}
        <Button type="button" variant="secondary" autoFocus onClick={onKeep}>
          Keep it
        </Button>
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Deleting…" : "Delete"}
        </Button>
      </Stack>
    </form>
  );
}
