// A Client Component: it has state (the action's result, whether it's being sent), so it
// needs JavaScript in the browser. It still renders on the server first, as HTML.
"use client";

import { useActionState, type ReactNode } from "react";

import { Alert } from "@/components/Alert";
import { Button, LinkButton } from "@/components/Button";

import styles from "./AuthForm.module.css";
import { INITIAL_AUTH_STATE, type AuthFormState } from "./form-state";

export type AuthAction = (state: AuthFormState, form: FormData) => Promise<AuthFormState>;

type Props = {
  action: AuthAction;
  /** Receives the email to put back after a failed attempt. */
  fields: (email: string) => ReactNode;
  submitLabel: string;
  pendingLabel: string;
  alternative: { href: string; label: string };
};

/** What sign in and register share: the error alert, the submit button and the way out. */
export function AuthForm({ action, fields, submitLabel, pendingLabel, alternative }: Props) {
  // useActionState wires a Server Action to this form: `formAction` goes in <form action>,
  // `state` is whatever the action last returned, `pending` is true while it runs.
  const [state, formAction, pending] = useActionState(action, INITIAL_AUTH_STATE);
  return (
    <form action={formAction} className={styles.form}>
      {/* Hidden while sending, so a repeated error mounts again and is announced again. */}
      {state.error && !pending && <Alert>{state.error}</Alert>}
      {fields(state.email)}
      <Button type="submit" disabled={pending}>
        {pending ? pendingLabel : submitLabel}
      </Button>
      <LinkButton href={alternative.href}>{alternative.label}</LinkButton>
    </form>
  );
}
