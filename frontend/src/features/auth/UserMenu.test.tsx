import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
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

  it("keeps the way out when the API fails, instead of breaking the whole page", async () => {
    vi.mocked(getCurrentUser).mockRejectedValue(new Error("The API answered 500 to /auth/me"));
    vi.spyOn(console, "error").mockImplementation(() => {});

    await renderMenu();

    expect(screen.queryByText(/Signed in as/)).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sign out" })).toBeInTheDocument();
  });

  it("still lets a missing session redirect to sign in", async () => {
    // A real redirect() error: Next.js marks it so unstable_rethrow can tell it apart.
    let redirectError: unknown;
    try {
      redirect("/sign-in");
    } catch (error) {
      redirectError = error;
    }
    vi.mocked(getCurrentUser).mockRejectedValue(redirectError);

    await expect(UserMenu()).rejects.toBe(redirectError);
  });

  it("falls back to the email when there's no name", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue({ email: "ana@example.com", fullName: null });

    await renderMenu();

    expect(screen.getByText("Signed in as ana@example.com")).toBeInTheDocument();
  });
});
