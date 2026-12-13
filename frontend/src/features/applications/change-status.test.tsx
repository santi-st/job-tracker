import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useRouter } from "next/navigation";
import { describe, expect, it, vi } from "vitest";

import { ChangeStatus } from "./ChangeStatus";
import type { StatusOption } from "./queries";

vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const OPTIONS: StatusOption[] = [
  { status: "offer", isFinal: false },
  { status: "rejected", isFinal: true },
  { status: "withdrawn", isFinal: true },
];

function open(action: (error: string | null, form: FormData) => Promise<string | null>) {
  render(<ChangeStatus current="interviewing" options={OPTIONS} action={action} />);
  const trigger = screen.getByRole("button", { name: "Change status" });
  // A real click also focuses the button; fireEvent doesn't.
  trigger.focus();
  fireEvent.click(trigger);
  return screen.getByRole("dialog", { name: "Change status" });
}

describe("ChangeStatus", () => {
  it("offers what the API allows and warns about the final ones (wireframe 3.3)", () => {
    const dialog = within(open(vi.fn()));

    expect(dialog.getByText("Current status: Interviewing")).toBeInTheDocument();
    expect(dialog.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Offer",
      "Rejected",
      "Withdrawn",
      "Cancel",
    ]);
    expect(
      dialog.getByText(
        "Rejected and Withdrawn are final: you won't be able to change the status again.",
      ),
    ).toBeInTheDocument();
  });

  it("sends the chosen status and closes", async () => {
    const action = vi.fn(async (_: string | null, form: FormData) => {
      expect(form.get("status")).toBe("offer");
      return null;
    });
    open(action);

    fireEvent.click(screen.getByRole("button", { name: "Offer" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(action).toHaveBeenCalledOnce();
  });

  it("stays open with the reason when it fails, and forgets it when reopened", async () => {
    open(async () => "Can't reach the server.");

    fireEvent.click(screen.getByRole("button", { name: "Offer" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the server.");

    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    fireEvent.click(screen.getByRole("button", { name: "Change status" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("can't be sent twice while it's being sent", async () => {
    open(() => new Promise(() => {}));

    fireEvent.click(screen.getByRole("button", { name: "Offer" }));

    await waitFor(() => expect(screen.getByRole("button", { name: "Rejected" })).toBeDisabled());
  });

  it("closes with Escape and gives the focus back to its button", async () => {
    const dialog = open(vi.fn());

    fireEvent.keyDown(dialog, { key: "Escape" });

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Change status" })).toHaveFocus();
  });

  it("keeps the focus when a final status takes its button away", async () => {
    const action = async () => null;
    const { rerender } = render(
      <ChangeStatus current="interviewing" options={OPTIONS} action={action} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Change status" }));
    fireEvent.click(screen.getByRole("button", { name: "Rejected" }));
    // The dialog closes first; the page's new data arrives right after.
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    rerender(<ChangeStatus current="rejected" options={[]} action={action} />);

    expect(screen.getByText("The status is now Rejected, which is final.")).toHaveFocus();
  });

  it("says nothing about a Job Application that was already closed", () => {
    const { container } = render(<ChangeStatus current="rejected" options={[]} action={vi.fn()} />);

    expect(container).toBeEmptyDOMElement();
  });

  it("starts over on a new visit: Next.js keeps the page, and an open dialog with it", () => {
    const element = <ChangeStatus current="interviewing" options={OPTIONS} action={vi.fn()} />;
    const { rerender } = render(element);
    fireEvent.click(screen.getByRole("button", { name: "Change status" }));

    vi.mocked(useRouter).mockReturnValue({ bfcacheId: "visit-2" } as ReturnType<typeof useRouter>);
    rerender(<ChangeStatus current="interviewing" options={OPTIONS} action={vi.fn()} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
