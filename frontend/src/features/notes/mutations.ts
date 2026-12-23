import "server-only";

import { authedApi, sendWrite } from "@/features/auth/authed-api";
import { GENERIC_ERROR, UNREACHABLE_ERROR } from "@/lib/api/messages";
import type { components } from "@/lib/api/schema";
import { failure } from "@/lib/form-state";

import type { NoteIds, NoteSaveFailure } from "./form-state";

type Answer = { error?: unknown; response: Response };

/** Words a 422. How long a Note can be is the API's rule. */
function toInvalid(error: unknown): NoteSaveFailure {
  const { errors } = error as components["schemas"]["ValidationErrorResponse"];
  const wrong = errors.find(({ loc }) => loc.at(-1) === "body");
  if (!wrong) {
    return failure(GENERIC_ERROR);
  }
  const body =
    wrong.type === "string_too_long" ? "this note is too long." : "write something first.";
  return { error: null, fieldErrors: { body } };
}

/** Sends a write. Null once it's saved; `missing` is what a 404 means for this write. */
async function send(
  request: () => Promise<Answer>,
  missing: string,
): Promise<NoteSaveFailure | null> {
  const answer = await sendWrite(request);
  if (!answer) {
    return failure(UNREACHABLE_ERROR);
  }
  if (answer.response.ok) {
    return null;
  }
  if (answer.response.status === 422) {
    return toInvalid(answer.error);
  }
  return failure(answer.response.status === 404 ? missing : GENERIC_ERROR);
}

const path = ({ applicationId, noteId }: NoteIds) => ({
  application_id: applicationId,
  note_id: noteId,
});

export async function addNote(
  applicationId: number,
  body: string,
): Promise<NoteSaveFailure | null> {
  const api = await authedApi();
  return send(
    () =>
      api.POST("/applications/{application_id}/notes", {
        params: { path: { application_id: applicationId } },
        body: { body },
      }),
    "This Job Application doesn't exist anymore.",
  );
}

export async function editNote(ids: NoteIds, body: string): Promise<NoteSaveFailure | null> {
  const api = await authedApi();
  return send(
    () =>
      api.PATCH("/applications/{application_id}/notes/{note_id}", {
        params: { path: path(ids) },
        body: { body },
      }),
    "This note doesn't exist anymore.",
  );
}

/** Returns why it wasn't deleted, or null when it's gone. */
export async function deleteNote(ids: NoteIds): Promise<NoteSaveFailure | null> {
  const api = await authedApi();
  return send(async () => {
    const answer = await api.DELETE("/applications/{application_id}/notes/{note_id}", {
      params: { path: path(ids) },
    });
    // Already gone (another tab) is what the User wanted, not a failure.
    return answer.response.status === 404
      ? { response: new Response(null, { status: 204 }) }
      : answer;
  }, GENERIC_ERROR);
}
