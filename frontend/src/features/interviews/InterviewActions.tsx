"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";

import { Alert } from "@/components/Alert";
import { Button, LinkButton } from "@/components/Button";
import { ButtonRow } from "@/components/ButtonRow";
import { Text } from "@/components/Text";
import { interviewStatusDisplay, type InterviewStatus } from "@/lib/interview-status";

/** Returns why it failed, or null once it's saved. */
type Action = (error: string | null, form: FormData) => Promise<string | null>;

type Props = {
  /** The interview's date, already formatted: it names each action. */
  date: string;
  current: InterviewStatus;
  /** The statuses to offer. */
  options: InterviewStatus[];
  /** Null when it can't be rescheduled. */
  rescheduleHref: string | null;
  action: Action;
};

// What the button says, by the status it changes to.
const LABELS: Record<InterviewStatus, string> = {
  completed: "Mark as completed",
  cancelled: "Cancel interview",
  scheduled: "Set back to scheduled",
};

/** An interview's actions (wireframe 3.1). New on every visit, like ChangeStatus. */
export function InterviewActions(props: Props) {
  const { bfcacheId } = useRouter();
  return <Actions key={bfcacheId} {...props} />;
}

function Actions({ date, options, rescheduleHref, action }: Props) {
  // The last change saved, numbered so that a second one mounts its notice again.
  const [changed, setChanged] = useState<{ to: InterviewStatus; count: number } | null>(null);
  const [error, formAction, pending] = useActionState(
    async (previous: string | null, form: FormData) => {
      const failure = await action(previous, form);
      if (failure === null) {
        const to = form.get("status") as InterviewStatus;
        setChanged((last) => ({ to, count: (last?.count ?? 0) + 1 }));
      }
      return failure;
    },
    null,
  );
  if (options.length === 0 && !rescheduleHref && !changed) {
    return null;
  }
  // Each one is a submit button: the form sends the name and value of the pressed one.
  const statusButton = (status: InterviewStatus) =>
    options.includes(status) && (
      <Button
        type="submit"
        name="status"
        value={status}
        variant="secondary"
        disabled={pending}
        // Which one: a list of buttons that all say "Cancel interview" is no help.
        aria-label={`${LABELS[status]} ${date}`}
      >
        {LABELS[status]}
      </Button>
    );
  return (
    <form action={formAction}>
      {/* Hidden while sending, so a repeated error mounts again and is announced again. */}
      {error && !pending && <Alert>{error}</Alert>}
      {/* The pressed button goes away with the new status: this takes the focus instead,
          so a keyboard or screen reader User isn't sent to the top of the page. */}
      {changed && !error && (
        <Text key={changed.count} variant="label" muted focusOnMount>
          {`Status changed to ${interviewStatusDisplay(changed.to).label}.`}
        </Text>
      )}
      <ButtonRow>
        {statusButton("completed")}
        {rescheduleHref && (
          <LinkButton href={rescheduleHref} variant="secondary" aria-label={`Reschedule ${date}`}>
            Reschedule
          </LinkButton>
        )}
        {statusButton("cancelled")}
        {statusButton("scheduled")}
      </ButtonRow>
    </form>
  );
}
