"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Stack } from "@/components/Stack";
import { Text } from "@/components/Text";

/** Returns why it failed. Once it's deleted it doesn't return: it goes to the list. */
type Action = (error: string | null) => Promise<string | null>;

/** The button and its confirmation (wireframe 3.4). New on every visit, like ChangeStatus. */
export function DeleteApplication({ action }: { action: Action }) {
  const { bfcacheId } = useRouter();
  return <DeleteDialog key={bfcacheId} action={action} />;
}

function DeleteDialog({ action }: { action: Action }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <Button type="button" variant="danger" onClick={() => setOpen(true)}>
        Delete
      </Button>
      <Dialog title="Delete this Job Application?" open={open} onClose={close}>
        <Confirmation action={action} onKeep={close} />
      </Dialog>
    </>
  );
}

function Confirmation({ action, onKeep }: { action: Action; onKeep: () => void }) {
  const [error, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction}>
      <Stack>
        {/* Hidden while sending, so a repeated error mounts again and is announced again. */}
        {error && !pending && <Alert>{error}</Alert>}
        <Text>Its interviews and notes are deleted too. This can&apos;t be undone.</Text>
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
