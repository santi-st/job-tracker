import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { InterviewActions } from "./InterviewActions";

vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const DATE = "Mon 30 Nov 2026, 11:00";

type Action = (error: string | null, form: FormData) => Promise<string | null>;

function renderActions(props: Partial<Parameters<typeof InterviewActions>[0]> = {}) {
  return render(
    <InterviewActions
      date={DATE}
      current="scheduled"
      options={["completed", "cancelled"]}
      rescheduleHref="/applications/7/interviews/2/edit"
      action={vi.fn()}
      {...props}
    />,
  );
}

// Buttons and links together, in the order they're shown.
const names = () =>
  [...document.querySelectorAll("a, button")].map((element) => element.textContent);

describe("InterviewActions", () => {
  it("shows the wireframe's actions in its order (3.1)", () => {
    renderActions();

    expect(names()).toEqual(["Mark as completed", "Reschedule", "Cancel interview"]);
  });

  it("names each action with its interview's date, for a screen reader's list", () => {
    renderActions();

    expect(screen.getByRole("button", { name: `Cancel interview ${DATE}` })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: `Reschedule ${DATE}` })).toHaveAttribute(
      "href",
      "/applications/7/interviews/2/edit",
    );
  });

  it("only offers what it's given: a completed one goes back to scheduled", () => {
    renderActions({ current: "completed", options: ["scheduled"], rescheduleHref: null });

    expect(names()).toEqual(["Set back to scheduled"]);
  });

  it("has nothing to show when nothing is allowed", () => {
    const { container } = renderActions({ options: [], rescheduleHref: null });

    expect(container).toBeEmptyDOMElement();
  });

  it("sends the pressed status, and says what changed where its button was", async () => {
    const action = vi.fn<Action>(async (_, form) => {
      expect(form.get("status")).toBe("cancelled");
      return null;
    });
    const { rerender } = renderActions({ action });

    fireEvent.click(screen.getByRole("button", { name: `Cancel interview ${DATE}` }));
    await waitFor(() => expect(action).toHaveBeenCalledOnce());
    // The page's new data arrives: the button that had the focus is gone.
    rerender(
      <InterviewActions
        date={DATE}
        current="cancelled"
        options={["scheduled"]}
        rescheduleHref={null}
        action={action}
      />,
    );

    expect(await screen.findByText("Status changed to Cancelled.")).toHaveFocus();
  });

  it("shows why it failed", async () => {
    renderActions({ action: async () => "Can't reach the server." });

    fireEvent.click(screen.getByRole("button", { name: `Cancel interview ${DATE}` }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Can't reach the server.");
    expect(screen.queryByText(/Status changed/)).not.toBeInTheDocument();
  });

  it("can't be sent twice while it's being sent", async () => {
    let answer = (_: string | null) => {};
    renderActions({ action: () => new Promise((resolve) => (answer = resolve)) });

    fireEvent.click(screen.getByRole("button", { name: `Cancel interview ${DATE}` }));

    await waitFor(() =>
      expect(screen.getByRole("button", { name: `Mark as completed ${DATE}` })).toBeDisabled(),
    );
    // React runs async actions together: one left unanswered would hold up the next test's.
    answer("Any reason.");
    await screen.findByRole("alert");
  });
});
