import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useRouter } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { submitDeleteNote, submitEditNote, submitNewNote } from "./actions";
import { NoteList } from "./NoteList";
import type { NoteItem } from "./queries";

vi.mock("./actions", () => ({
  submitDeleteNote: vi.fn(),
  submitEditNote: vi.fn(),
  submitNewNote: vi.fn(),
}));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const FIRST: NoteItem = { id: 1, body: "First call", createdAt: "2026-12-10T14:15:00Z" };
const SECOND: NoteItem = { id: 2, body: "Tech lead\nLiked it", createdAt: "2026-12-18T19:40:00Z" };
const FIRST_DATE = "Thu 10 Dec 2026, 11:15";

const section = (notes: NoteItem[]) => (
  <NoteList applicationId={7} notes={notes} timeZone="America/Argentina/Buenos_Aires" />
);
const newNote = () => screen.getByLabelText("New note");
const button = (name: string) => screen.getByRole("button", { name });

function add(text: string) {
  fireEvent.change(newNote(), { target: { value: text } });
  fireEvent.click(button("Add note"));
}

function startEditing() {
  fireEvent.click(button(`Edit note from ${FIRST_DATE}`));
  return screen.getByLabelText("Edit note");
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(useRouter).mockReturnValue({ bfcacheId: "visit-1" } as ReturnType<typeof useRouter>);
  vi.mocked(submitNewNote).mockResolvedValue(null);
  vi.mocked(submitEditNote).mockResolvedValue(null);
  vi.mocked(submitDeleteNote).mockResolvedValue(null);
});

describe("NoteList", () => {
  it("lists each Note under its date, in the User's time zone, in the order given", () => {
    render(section([SECOND, FIRST]));

    const region = screen.getByRole("region", { name: "Notes" });
    const dates = within(region).getAllByRole("heading", { level: 3 });
    expect(dates.map((date) => date.textContent)).toEqual(["Fri 18 Dec 2026, 16:40", FIRST_DATE]);
    expect(within(region).getByText("First call")).toBeInTheDocument();
  });

  it("keeps the line breaks the User typed", () => {
    render(section([SECOND]));

    expect(screen.getByText(/Tech lead/)).toHaveStyle({ whiteSpace: "pre-wrap" });
  });

  it("says when there are none", () => {
    render(section([]));

    expect(screen.getByText("No notes yet.")).toBeInTheDocument();
  });
});

describe("adding a Note", () => {
  it("sends it, empties the field and says so", async () => {
    render(section([]));

    add("First call");

    expect(await screen.findByText("Note added.")).toHaveFocus();
    expect(vi.mocked(submitNewNote).mock.calls[0][0]).toBe(7);
    expect(vi.mocked(submitNewNote).mock.calls[0][1].get("body")).toBe("First call");
    expect(newNote()).toHaveValue("");
  });

  it("keeps what was typed when it fails, and goes to the field that's wrong", async () => {
    vi.mocked(submitNewNote).mockResolvedValue({
      error: null,
      fieldErrors: { body: "this note is too long." },
    });
    render(section([]));

    add("A very long note");

    await waitFor(() =>
      expect(newNote()).toHaveAccessibleDescription("Error: this note is too long."),
    );
    expect(newNote()).toHaveValue("A very long note");
    expect(newNote()).toHaveFocus();
  });

  it("shows a failure that isn't about the text", async () => {
    vi.mocked(submitNewNote).mockResolvedValue({ error: "Can't reach.", fieldErrors: {} });
    render(section([]));

    add("First call");

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach.");
    expect(newNote()).toHaveValue("First call");
  });
});

describe("editing a Note", () => {
  it("opens its text in the same card, with the focus on it (wireframe 3.5)", () => {
    render(section([FIRST]));

    const field = startEditing();

    expect(field).toHaveValue("First call");
    expect(field).toHaveFocus();
  });

  it("saves the one it was opened on, closes and says so", async () => {
    render(section([SECOND, FIRST]));

    fireEvent.change(startEditing(), { target: { value: "Edited" } });
    fireEvent.click(button("Save"));

    expect(await screen.findByText("Note saved.")).toHaveFocus();
    expect(vi.mocked(submitEditNote).mock.calls[0][0]).toEqual({ applicationId: 7, noteId: 1 });
    expect(vi.mocked(submitEditNote).mock.calls[0][1].get("body")).toBe("Edited");
    expect(screen.queryByLabelText("Edit note")).not.toBeInTheDocument();
  });

  it("changes nothing on Cancel, and gives the focus back to Edit", () => {
    render(section([FIRST]));

    fireEvent.change(startEditing(), { target: { value: "Edited" } });
    fireEvent.click(button("Cancel"));

    expect(submitEditNote).not.toHaveBeenCalled();
    expect(screen.getByText("First call")).toBeInTheDocument();
    expect(button(`Edit note from ${FIRST_DATE}`)).toHaveFocus();
  });

  it("stays open with what was typed when it fails", async () => {
    vi.mocked(submitEditNote).mockResolvedValue({ error: "It's gone.", fieldErrors: {} });
    render(section([FIRST]));

    fireEvent.change(startEditing(), { target: { value: "Edited" } });
    fireEvent.click(button("Save"));

    expect(await screen.findByRole("alert")).toHaveTextContent("It's gone.");
    expect(screen.getByLabelText("Edit note")).toHaveValue("Edited");
  });
});

describe("deleting a Note", () => {
  const openDialog = () => {
    fireEvent.click(button(`Delete note from ${FIRST_DATE}`));
    return within(screen.getByRole("dialog", { name: "Delete this note?" }));
  };

  it("asks first, and then deletes that one (wireframe 3.6)", async () => {
    // Like the server: the refreshed page, without the Note, comes with the answer.
    const { rerender } = render(section([SECOND, FIRST]));
    const dialog = openDialog();
    expect(submitDeleteNote).not.toHaveBeenCalled();

    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));
    await waitFor(() =>
      expect(submitDeleteNote).toHaveBeenCalledWith({ applicationId: 7, noteId: 1 }),
    );
    rerender(section([SECOND]));

    expect(await screen.findByText("Note deleted.")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("stays open with the reason when it fails", async () => {
    vi.mocked(submitDeleteNote).mockResolvedValue("Can't reach.");
    render(section([FIRST]));
    const dialog = openDialog();

    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("Can't reach.");
    expect(screen.queryByText("Note deleted.")).not.toBeInTheDocument();
  });
});

describe("a new visit", () => {
  it("starts over: Next.js keeps the page, with a half-done edit in it", () => {
    const { rerender } = render(section([FIRST]));
    startEditing();

    vi.mocked(useRouter).mockReturnValue({ bfcacheId: "visit-2" } as ReturnType<typeof useRouter>);
    rerender(section([FIRST]));

    expect(screen.queryByLabelText("Edit note")).not.toBeInTheDocument();
  });
});
