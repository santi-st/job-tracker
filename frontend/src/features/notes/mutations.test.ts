import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSessionToken } from "@/features/auth/session";
import { GENERIC_ERROR, UNREACHABLE_ERROR } from "@/lib/api/messages";

import { apiAnswers } from "../../../test/api";

import { addNote, deleteNote, editNote } from "./mutations";

vi.mock("@/features/auth/session", () => ({ readSessionToken: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const IDS = { applicationId: 7, noteId: 3 };
const GONE = "This note doesn't exist anymore.";

const invalid = (type: string, loc: string[] = ["body", "body"]) => ({
  code: "validation_error",
  detail: "Invalid request",
  errors: [{ loc, type, msg: "Invalid" }],
});

beforeEach(() => vi.mocked(readSessionToken).mockResolvedValue("jwt"));
afterEach(() => vi.unstubAllGlobals());

describe("addNote", () => {
  it("sends the text to that Job Application", async () => {
    const fetch = apiAnswers(201, { id: 3 });

    expect(await addNote(7, "First call")).toBeNull();

    const request = fetch.mock.calls[0][0];
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/applications/7/notes");
    expect(await request.json()).toEqual({ body: "First call" });
  });

  it.each([
    ["string_too_short", "write something first."],
    ["string_too_long", "this note is too long."],
  ])("words the API's %s next to the field", async (type, message) => {
    apiAnswers(422, invalid(type));

    expect(await addNote(7, "")).toEqual({ error: null, fieldErrors: { body: message } });
  });

  it("doesn't blame the text for a 422 about something else", async () => {
    apiAnswers(422, invalid("less_than_equal", ["path", "application_id"]));

    expect(await addNote(7, "First call")).toEqual({ error: GENERIC_ERROR, fieldErrors: {} });
  });

  it("says when the Job Application is gone", async () => {
    apiAnswers(404, { code: "job_application_not_found", detail: "Job Application not found" });

    expect(await addNote(7, "First call")).toMatchObject({
      error: "This Job Application doesn't exist anymore.",
    });
  });

  it("says when the API can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    expect(await addNote(7, "First call")).toMatchObject({ error: UNREACHABLE_ERROR });
  });
});

describe("editNote", () => {
  it("sends the new text to that Note", async () => {
    const fetch = apiAnswers(200, { id: 3 });

    expect(await editNote(IDS, "Edited")).toBeNull();

    const request = fetch.mock.calls[0][0];
    expect(request.method).toBe("PATCH");
    expect(new URL(request.url).pathname).toBe("/applications/7/notes/3");
    expect(await request.json()).toEqual({ body: "Edited" });
  });

  it("says when the Note is gone", async () => {
    apiAnswers(404, { code: "note_not_found", detail: "Note not found" });

    expect(await editNote(IDS, "Edited")).toMatchObject({ error: GONE });
  });
});

describe("deleteNote", () => {
  it("deletes that Note", async () => {
    const fetch = apiAnswers(204);

    expect(await deleteNote(IDS)).toBeNull();

    const request = fetch.mock.calls[0][0];
    expect(request.method).toBe("DELETE");
    expect(new URL(request.url).pathname).toBe("/applications/7/notes/3");
  });

  it("counts one that's already gone as deleted", async () => {
    apiAnswers(404, { code: "note_not_found", detail: "Note not found" });

    expect(await deleteNote(IDS)).toBeNull();
  });

  it("says why it failed", async () => {
    apiAnswers(500, { detail: "Internal Server Error" });

    expect(await deleteNote(IDS)).toMatchObject({ error: GENERIC_ERROR });
  });
});
