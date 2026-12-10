import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { getCurrentUser } from "./current-user";
import { UserMenu } from "./UserMenu";

vi.mock("./current-user", () => ({ getCurrentUser: vi.fn() }));
vi.mock("./actions", () => ({ signOut: vi.fn() }));

// UserMenu is an async Server Component: awaiting it gives the JSX it renders.
async function renderMenu() {
  render(await UserMenu());
}

describe("UserMenu", () => {
  it("greets the User by name", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ email: "ana@example.com", fullName: "Ana" });

    await renderMenu();

    expect(screen.getByText("Signed in as Ana")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("falls back to the email when there's no name", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ email: "ana@example.com", fullName: null });

    await renderMenu();

    expect(screen.getByText("Signed in as ana@example.com")).toBeInTheDocument();
  });
});
