"use client";

import { useActionState, type ReactNode } from "react";

import { FormFrame } from "@/components/FormFrame";
import { TextField } from "@/components/TextField";

import type { NoteSaveFailure } from "./form-state";

/** Returns why it failed, or null once it's saved. */
export type SaveNote = (form: FormData) => Promise<NoteSaveFailure | null>;

type Props = {
  label: string;
  hint?: string;
  /** The text to start from, when editing. */
  body?: string;
  focusOnMount?: boolean;
  save: SaveNote;
  onSaved: () => void;
  buttons: (pending: boolean) => ReactNode;
};

type State = { failure: NoteSaveFailure | null; body: string; attempt: number };

/** The text of a Note, new or existing. After saving, it's empty and ready for another. */
export function NoteForm({ label, hint, body = "", focusOnMount, save, onSaved, buttons }: Props) {
  const [state, action, pending] = useActionState(
    async ({ attempt }: State, form: FormData): Promise<State> => {
      const failure = await save(form);
      if (!failure) {
        onSaved();
      }
      const typed = failure ? String(form.get("body")) : "";
      return { failure, body: typed, attempt: attempt + 1 };
    },
    { failure: null, body, attempt: 0 },
  );
  const invalid = state.failure?.fieldErrors.body;
  return (
    <FormFrame
      action={action}
      pending={pending}
      error={state.failure?.error ?? null}
      attempt={state.attempt}
      buttons={buttons(pending)}
    >
      <TextField
        label={label}
        name="body"
        rows={3}
        hint={hint}
        defaultValue={state.body}
        error={invalid}
        focusOnMount={Boolean(invalid) || (focusOnMount && state.attempt === 0)}
      />
    </FormFrame>
  );
}
