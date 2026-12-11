import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SkeletonCard } from "./SkeletonCard";
import { StatusMessage } from "./StatusMessage";

describe("StatusMessage", () => {
  it("shows a title, an explanation and an optional action", () => {
    render(
      <StatusMessage
        title="Nothing with this status"
        text="No Job Application is Accepted."
        action={<button type="button">Clear filter</button>}
      />,
    );

    expect(screen.getByRole("heading", { name: "Nothing with this status" })).toBeInTheDocument();
    expect(screen.getByText("No Job Application is Accepted.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Clear filter" })).toBeInTheDocument();
  });

  it("is quiet by default: an empty list isn't an error", () => {
    render(<StatusMessage title="No Job Applications yet" text="Add the first one." />);

    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("as an error, is announced and takes the focus", () => {
    render(<StatusMessage title="We couldn't load the list" text="Try again." isError />);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("We couldn't load the list");
    expect(alert).toHaveFocus();
  });
});

describe("SkeletonCard", () => {
  it("is hidden from screen readers: the list announces 'Loading' once", () => {
    const { container } = render(<SkeletonCard />);

    expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  });
});
