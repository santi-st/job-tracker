import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { submitDeleteNote, submitEditNote, submitNewNote } from "./actions";
import { addNote, deleteNote, editNote } from "./mutations";

vi.mock("./mutations", () => ({ addNote: vi.fn(), deleteNote: vi.fn(), editNote: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const IDS = { applicationId: 7, noteId: 3 };
const FAILURE = { error: "Any reason.", fieldErrors: {} };

function form(body: string): FormData {
  const data = new FormData();
  data.set("body", body);
  return data;
}

beforeEach(() => vi.clearAllMocks());

describe.each([
  ["submitNewNote", () => submitNewNote(7, form("Hi")), addNote, [7, "Hi"]],
  ["submitEditNote", () => submitEditNote(IDS, form("Hi")), editNote, [IDS, "Hi"]],
  ["submitDeleteNote", () => submitDeleteNote(IDS), deleteNote, [IDS]],
])("%s", (_, submit, mutation, sent) => {
  it("saves and refreshes the pages", async () => {
    vi.mocked(mutation).mockResolvedValue(null);

    expect(await submit()).toBeNull();

    expect(mutation).toHaveBeenCalledWith(...sent);
    expect(revalidatePath).toHaveBeenCalledWith("/applications", "layout");
  });

  it("refreshes nothing when it fails: that could take away what the User typed", async () => {
    vi.mocked(mutation).mockResolvedValue(FAILURE);

    expect(await submit()).not.toBeNull();

    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("a Note's text", () => {
  it("keeps plain line breaks: a browser's form sends them as CR LF", async () => {
    await submitNewNote(7, form("One\r\nTwo"));

    expect(addNote).toHaveBeenCalledWith(7, "One\nTwo");
  });
});
