import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useRouter } from "next/navigation";
import { describe, expect, it, vi } from "vitest";

import { DeleteApplication } from "./DeleteApplication";

vi.mock("next/navigation", () => import("../../../test/next-navigation"));

function open(action: () => Promise<string | null>) {
  render(<DeleteApplication action={action} />);
  const trigger = screen.getByRole("button", { name: "Delete" });
  // A real click also focuses the button; fireEvent doesn't.
  trigger.focus();
  fireEvent.click(trigger);
  return within(screen.getByRole("dialog", { name: "Delete this Job Application?" }));
}

describe("DeleteApplication", () => {
  it("says what goes with it, and that there's no way back (wireframe 3.4)", () => {
    const dialog = open(vi.fn());

    expect(
      dialog.getByText("Its interviews and notes are deleted too. This can't be undone."),
    ).toBeInTheDocument();
  });

  it("starts on the safe option, so a hasty Enter deletes nothing", () => {
    const dialog = open(vi.fn());

    expect(dialog.getByRole("button", { name: "Keep it" })).toHaveFocus();
  });

  it("deletes nothing until it's confirmed", async () => {
    const action = vi.fn();
    const dialog = open(action);

    fireEvent.click(dialog.getByRole("button", { name: "Keep it" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(action).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Delete" })).toHaveFocus();
  });

  it("deletes once confirmed, and can't be sent twice meanwhile", async () => {
    let answer = (_: string | null) => {};
    const action = vi.fn(() => new Promise<string | null>((resolve) => (answer = resolve)));
    const dialog = open(action);

    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await dialog.findByRole("button", { name: "Deleting…" })).toBeDisabled();
    expect(action).toHaveBeenCalledOnce();

    // React runs async actions together: one left unanswered would hold up the next test's.
    answer("Any reason.");
    await dialog.findByRole("alert");
  });

  it("stays open with the reason when it fails", async () => {
    const dialog = open(async () => "Can't reach the server.");

    fireEvent.click(dialog.getByRole("button", { name: "Delete" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent("Can't reach the server.");
    expect(dialog.getByRole("button", { name: "Delete" })).toBeEnabled();
  });

  it("starts over on a new visit: Next.js keeps the page, and an open dialog with it", () => {
    const { rerender } = render(<DeleteApplication action={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));

    vi.mocked(useRouter).mockReturnValue({ bfcacheId: "visit-2" } as ReturnType<typeof useRouter>);
    rerender(<DeleteApplication action={vi.fn()} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
