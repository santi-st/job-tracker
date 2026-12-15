"use client";

import { useRouter } from "next/navigation";
import { useActionState } from "react";

import { FormShell } from "@/components/FormShell";
import { SelectField } from "@/components/SelectField";
import { TextField } from "@/components/TextField";
import { APPLICATION_STATUSES, applicationStatusDisplay } from "@/lib/application-status";

import { initialFormState, type ApplicationFormState, type ApplicationValues } from "./form-state";

type Props = {
  action: (state: ApplicationFormState, form: FormData) => Promise<ApplicationFormState>;
  initial: ApplicationValues;
  submitLabel: string;
  pendingLabel: string;
  cancelHref: string;
  /** Only a new one chooses its status here. */
  withStatus?: boolean;
};

const STATUS_OPTIONS = APPLICATION_STATUSES.map((status) => ({
  value: status,
  label: applicationStatusDisplay(status).label,
}));

/**
 * The form for New and Edit, built again on every visit. Next.js keeps a visited page
 * mounted but hidden, and inputs only read `defaultValue` when they mount, so without a
 * key, coming back would show old text. Two things make a form outdated:
 * - what's saved changed: the old values would be sent back over the new ones;
 * - it's a new visit (bfcacheId): a cancelled draft would look like saved data. The
 *   browser's back and forward keep the id, and so the draft.
 */
export function ApplicationForm(props: Props) {
  const { bfcacheId } = useRouter();
  return <Fields key={`${bfcacheId} ${JSON.stringify(props.initial)}`} {...props} />;
}

/**
 * Wireframes 4.1–4.3. No `required` on the inputs: the
 * browser's own message would show up instead of ours, and the API validates anyway.
 */
function Fields({ action, initial, withStatus = true, ...labels }: Props) {
  const [state, formAction, pending] = useActionState(action, initialFormState(initial));
  const { values, fieldErrors } = state;
  // In the order they're shown: the focus goes to the first one that's wrong.
  const firstInvalid = (["company", "position", "jobUrl"] as const).find(
    (name) => fieldErrors[name],
  );
  const errorProps = (name: keyof typeof fieldErrors) => ({
    error: fieldErrors[name],
    focusOnMount: name === firstInvalid,
  });
  return (
    <FormShell
      action={formAction}
      pending={pending}
      error={state.error}
      attempt={state.attempt}
      {...labels}
    >
      <TextField
        label="Company (required)"
        name="company"
        autoComplete="organization"
        defaultValue={values.company}
        {...errorProps("company")}
      />
      <TextField
        label="Position (required)"
        name="position"
        autoComplete="off"
        defaultValue={values.position}
        {...errorProps("position")}
      />
      <TextField
        label="Job posting URL (optional)"
        name="job_url"
        // The phone's URL keyboard, without type="url" and the browser's own validation.
        inputMode="url"
        autoComplete="off"
        hint="Starts with http:// or https://"
        defaultValue={values.jobUrl}
        {...errorProps("jobUrl")}
      />
      {withStatus && (
        <SelectField
          label="Status"
          name="status"
          defaultValue={values.status}
          options={STATUS_OPTIONS}
        />
      )}
    </FormShell>
  );
}
