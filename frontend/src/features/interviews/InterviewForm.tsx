"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";

import { FormShell } from "@/components/FormShell";
import { Text } from "@/components/Text";
import { TextField } from "@/components/TextField";

import type { InterviewFormState, InterviewValues } from "./form-state";

type Props = {
  action: (state: InterviewFormState, form: FormData) => Promise<InterviewFormState>;
  initial: InterviewValues;
  /** Whose clock the time is on, already formatted: formatting it here too could differ. */
  timeZoneLabel: string;
  help: string;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
};

/** Built again on every visit and when the saved date changes, like ApplicationForm. */
export function InterviewForm(props: Props) {
  const { bfcacheId } = useRouter();
  return <Fields key={`${bfcacheId} ${JSON.stringify(props.initial)}`} {...props} />;
}

/** Wireframes 5.1 and 5.2. The browser's own pickers, in the order its language uses. */
function Fields({ action, initial, timeZoneLabel, help, ...labels }: Props) {
  const [{ values, error, fieldErrors, attempt }, formAction, pending] = useActionState(action, {
    error: null,
    fieldErrors: {},
    values: initial,
    attempt: 0,
  });
  return (
    <FormShell action={formAction} pending={pending} error={error} attempt={attempt} {...labels}>
      <TextField
        label="Date (required)"
        name="date"
        type="date"
        defaultValue={values.date}
        error={fieldErrors.date}
        focusOnMount={Boolean(fieldErrors.date)}
      />
      <TextField
        label="Time (required)"
        name="time"
        type="time"
        hint={`Your time zone: ${timeZoneLabel}`}
        defaultValue={values.time}
        error={fieldErrors.time}
        // The focus goes to the first wrong field.
        focusOnMount={Boolean(fieldErrors.time) && !fieldErrors.date}
      />
      <Text variant="label" muted>
        {help}
      </Text>
    </FormShell>
  );
}
