import { formatDateTime } from "@/lib/dates";

import { submitDeleteNote, submitEditNote, submitNewNote } from "./actions";
import { Notes } from "./Notes";
import type { NoteItem } from "./queries";

type Props = { applicationId: number; notes: NoteItem[]; timeZone: string };

/**
 * A Job Application's Notes (wireframe 3.1). The Server Component half: it formats the
 * dates (see lib/dates.ts) and binds each action to its Note. A closed Job Application
 * looks the same: it still takes Notes.
 */
export function NoteList({ applicationId, notes, timeZone }: Props) {
  return (
    <Notes
      add={submitNewNote.bind(null, applicationId)}
      notes={notes.map(({ id, body, createdAt }) => ({
        id,
        body,
        date: formatDateTime(createdAt, timeZone, { withYear: true }),
        edit: submitEditNote.bind(null, { applicationId, noteId: id }),
        remove: submitDeleteNote.bind(null, { applicationId, noteId: id }),
      }))}
    />
  );
}
