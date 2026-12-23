"use client";

import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";

import { Button } from "@/components/Button";
import { ButtonRow } from "@/components/ButtonRow";
import { Stack } from "@/components/Stack";
import { Text } from "@/components/Text";

import { NoteCard, type NoteCardItem } from "./NoteCard";
import { NoteForm, type SaveNote } from "./NoteForm";

type Props = { add: SaveNote; notes: NoteCardItem[] };

/** The section, new on every visit: Next.js keeps visited pages, with their state. */
export function Notes(props: Props) {
  const { bfcacheId } = useRouter();
  return <Section key={bfcacheId} {...props} />;
}

function Section({ add, notes }: Props) {
  // The last thing done, numbered so that doing it again mounts the notice again.
  const [done, setDone] = useState<{ notice: string; count: number } | null>(null);
  // A transition, so React shows the notice together with the refreshed list and not
  // before: a card about to go away would take the focus with it.
  const announce = (notice: string) =>
    startTransition(() => setDone((last) => ({ notice, count: (last?.count ?? 0) + 1 })));
  return (
    <section aria-labelledby="notes-title">
      <Stack>
        <Text variant="heading" id="notes-title">
          Notes
        </Text>
        <NoteForm
          label="New note"
          hint="What you talked about, and with whom."
          save={add}
          onSaved={() => announce("Note added.")}
          buttons={(pending) => (
            <ButtonRow>
              <Button type="submit" disabled={pending}>
                {pending ? "Adding…" : "Add note"}
              </Button>
            </ButtonRow>
          )}
        />
        {/* Takes the focus: the pressed button may be gone, with its card. */}
        {done && (
          <Text key={done.count} variant="label" muted focusOnMount>
            {done.notice}
          </Text>
        )}
        {notes.length === 0 ? (
          <Text muted>No notes yet.</Text>
        ) : (
          <Stack component="ul">
            {notes.map((note) => (
              <NoteCard key={note.id} note={note} announce={announce} />
            ))}
          </Stack>
        )}
      </Stack>
    </section>
  );
}
