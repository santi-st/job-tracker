"use server";

import { refreshApplications } from "@/features/applications/refresh";

import type { NoteIds, NoteSaveFailure } from "./form-state";
import { addNote, deleteNote, editNote } from "./mutations";

function readBody(form: FormData): string {
  // A browser sends a form's line breaks as CR LF, whatever was typed.
  return String(form.get("body") ?? "").replaceAll("\r\n", "\n");
}

/**
 * Null once it's saved. Only then are the pages refreshed: after a failure, a refresh could
 * take the Note's card away (it was deleted in another tab) with what the User typed in it.
 */
function finish(failure: NoteSaveFailure | null): NoteSaveFailure | null {
  if (!failure) {
    refreshApplications();
  }
  return failure;
}

// The ids are bound by NoteList and travel through the browser, so they can be tampered
// with. That's fine: the API checks on every request that the User owns them.

export async function submitNewNote(
  applicationId: number,
  form: FormData,
): Promise<NoteSaveFailure | null> {
  return finish(await addNote(applicationId, readBody(form)));
}

export async function submitEditNote(
  ids: NoteIds,
  form: FormData,
): Promise<NoteSaveFailure | null> {
  return finish(await editNote(ids, readBody(form)));
}

/** Returns why it failed, or null. */
export async function submitDeleteNote(ids: NoteIds): Promise<string | null> {
  return finish(await deleteNote(ids))?.error ?? null;
}
