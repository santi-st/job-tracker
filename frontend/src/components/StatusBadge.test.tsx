import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it("shows the label as text, so the status never depends on color alone", () => {
    render(<StatusBadge label="Rejected" tone="red" />);

    expect(screen.getByText("Rejected")).toBeInTheDocument();
  });

  it("applies the tone as a data attribute the CSS styles", () => {
    render(<StatusBadge label="Offer" tone="amber" />);

    expect(screen.getByText("Offer")).toHaveAttribute("data-tone", "amber");
  });
});
