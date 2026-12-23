"use client";

import { startTransition, useState } from "react";

import { Button } from "@/components/Button";
import { ButtonRow } from "@/components/ButtonRow";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { MultilineText } from "@/components/MultilineText";
import { Panel } from "@/components/Panel";
import { Text } from "@/components/Text";

import { NoteForm, type SaveNote } from "./NoteForm";

export type NoteCardItem = {
  id: number;
  body: string;
  /** Already formatted: it heads the card and names its actions. */
  date: string;
  edit: SaveNote;
  /** Returns why it failed, or null once it's deleted. */
  remove: () => Promise<string | null>;
};

type Props = { note: NoteCardItem; announce: (notice: string) => void };

/** One Note, read or edited in place (wireframes 3.1 and 3.5). */
export function NoteCard({ note, announce }: Props) {
  // "cancelled" reads like "reading", but Edit takes back the focus it had.
  const [mode, setMode] = useState<"reading" | "editing" | "cancelled">("reading");

  const saved = () => {
    // Together with the refreshed text: closing before would show the old one for a moment.
    startTransition(() => setMode("reading"));
    announce("Note saved.");
  };
  const remove = async () => {
    const error = await note.remove();
    if (error === null) {
      announce("Note deleted.");
    }
    return error;
  };

  return (
    <Panel component="li">
      <Text component="h3" strong>
        {note.date}
      </Text>
      {mode === "editing" ? (
        <NoteForm
          label="Edit note"
          body={note.body}
          focusOnMount
          save={note.edit}
          onSaved={saved}
          buttons={(pending) => (
            <ButtonRow>
              <Button type="submit" disabled={pending}>
                {pending ? "Saving…" : "Save"}
              </Button>
              <Button type="button" variant="secondary" onClick={() => setMode("cancelled")}>
                Cancel
              </Button>
            </ButtonRow>
          )}
        />
      ) : (
        <>
          <MultilineText>{note.body}</MultilineText>
          <ButtonRow>
            <Button
              type="button"
              variant="secondary"
              autoFocus={mode === "cancelled"}
              onClick={() => setMode("editing")}
              // Which one: a list of buttons that all say "Edit" is no help.
              aria-label={`Edit note from ${note.date}`}
            >
              Edit
            </Button>
            <ConfirmDelete
              title="Delete this note?"
              warning="This can't be undone."
              buttonLabel={`Delete note from ${note.date}`}
              action={remove}
            />
          </ButtonRow>
        </>
      )}
    </Panel>
  );
}
