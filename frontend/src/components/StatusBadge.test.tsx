import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { StatusBadge } from "./StatusBadge";

describe("StatusBadge", () => {
  it("shows the label as text, so the status never depends on color alone", () => {
    render(<StatusBadge label="Rejected" tone="red" />);

    expect(screen.getByText("Rejected")).toBeInTheDocument();
  });

  it("uses the tone's soft background and dark text from the design tokens", () => {
    render(<StatusBadge label="Offer" tone="amber" />);

    const badge = screen.getByText("Offer").closest(".MuiChip-root")!;
    expect(getComputedStyle(badge).backgroundColor).toBe("rgb(255, 241, 214)"); // amberSoft
    expect(getComputedStyle(badge).color).toBe("rgb(122, 75, 0)"); // amberText
  });
});
