"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";

import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Dialog } from "@/components/Dialog";
import { Stack } from "@/components/Stack";
import { Text } from "@/components/Text";
import { applicationStatusDisplay, type ApplicationStatus } from "@/lib/application-status";

import type { StatusOption } from "./queries";

/** Returns why it failed, or null once it's saved. */
type Action = (error: string | null, form: FormData) => Promise<string | null>;

type Props = { current: ApplicationStatus; options: StatusOption[]; action: Action };

const label = (status: ApplicationStatus) => applicationStatusDisplay(status).label;

/**
 * The button and its dialog (wireframe 3.3), built again on every visit: Next.js keeps a
 * visited page mounted, so leaving it with the dialog open would find it open on return.
 */
export function ChangeStatus(props: Props) {
  const { bfcacheId } = useRouter();
  return <StatusDialog key={bfcacheId} {...props} />;
}

/** The options come from the API; with none, it's closed and there's no button (3.2). */
function StatusDialog(props: Props) {
  const [dialog, setDialog] = useState<"unused" | "open" | "closed">("unused");
  const close = () => setDialog("closed");
  const isFinal = props.options.length === 0;
  return (
    <>
      {!isFinal && (
        <Button type="button" variant="secondary" onClick={() => setDialog("open")}>
          Change status
        </Button>
      )}
      {/* The focus went back to the button, which has just gone: this takes it, so a
          keyboard or screen reader User isn't sent to the top of the page. */}
      {isFinal && dialog === "closed" && (
        <Text variant="label" muted focusOnMount>
          {`The status is now ${label(props.current)}, which is final.`}
        </Text>
      )}
      <Dialog title="Change status" open={dialog === "open"} onClose={close}>
        <StatusForm {...props} onDone={close} />
      </Dialog>
    </>
  );
}

function StatusForm({ current, options, action, onDone }: Props & { onDone: () => void }) {
  const [error, formAction, pending] = useActionState(
    async (previous: string | null, form: FormData) => {
      const failure = await action(previous, form);
      if (failure === null) {
        onDone();
      }
      return failure;
    },
    null,
  );
  return (
    <form action={formAction}>
      <Stack>
        {/* Hidden while sending, so a repeated error mounts again and is announced again. */}
        {error && !pending && <Alert>{error}</Alert>}
        <Text>Current status: {label(current)}</Text>
        {options.map(({ status }) => (
          // Each option is a submit button: the form sends the name and value of the one
          // that was pressed, and only that one.
          <Button
            key={status}
            type="submit"
            name="status"
            value={status}
            variant="secondary"
            disabled={pending}
          >
            {label(status)}
          </Button>
        ))}
        <FinalWarning options={options} />
        <Button type="button" variant="ghost" onClick={onDone}>
          Cancel
        </Button>
      </Stack>
    </form>
  );
}

// "Rejected and Withdrawn", "Accepted, Rejected and Withdrawn".
const LIST = new Intl.ListFormat("en-GB");

function FinalWarning({ options }: { options: StatusOption[] }) {
  const final = options.filter((option) => option.isFinal).map((option) => label(option.status));
  if (final.length === 0) {
    return null;
  }
  const verb = final.length === 1 ? "is" : "are";
  return (
    <Text variant="label" muted>
      {`${LIST.format(final)} ${verb} final: you won't be able to change the status again.`}
    </Text>
  );
}
