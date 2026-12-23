import type { SaveFailure } from "@/lib/form-state";

export type NoteSaveFailure = SaveFailure<"body">;

/** A Note only exists within its Job Application, so it takes both to find it. */
export type NoteIds = { applicationId: number; noteId: number };
