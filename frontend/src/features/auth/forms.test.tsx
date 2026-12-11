import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { AuthFormState } from "./form-state";
import { RegisterForm } from "./RegisterForm";
import { SignInForm } from "./SignInForm";

// The forms get their Server Action as a prop, so a test can pass a plain async function.
function failingAction(error: string) {
  return vi.fn(async (_: AuthFormState, form: FormData) => ({
    error,
    email: String(form.get("email")),
  }));
}

describe("SignInForm", () => {
  it("has the fields and the way to register from the wireframe", () => {
    render(<SignInForm action={failingAction("")} />);

    expect(screen.getByLabelText("Email")).toBeRequired();
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "password");
    expect(screen.getByRole("link", { name: "Create an account" })).toHaveAttribute(
      "href",
      "/register",
    );
  });

  it("shows the action's error and keeps the email", async () => {
    render(<SignInForm action={failingAction("Incorrect email or password.")} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "wrong-pass" } });

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Incorrect email or password.");
    expect(screen.getByLabelText("Email")).toHaveValue("ana@example.com");
    expect(screen.getByLabelText("Password")).toHaveValue("");
  });

  it("can't be sent twice while it's being sent", async () => {
    const neverAnswers = vi.fn(() => new Promise<AuthFormState>(() => {}));
    render(<SignInForm action={neverAnswers} />);
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ana@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "s3cret-pass" } });

    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByRole("button", { name: "Signing in…" })).toBeDisabled();
  });
});

describe("RegisterForm", () => {
  it("has the fields from the wireframe, with the password rules", () => {
    render(<RegisterForm action={failingAction("")} />);

    expect(screen.getByLabelText("Full name (optional)")).not.toBeRequired();
    expect(screen.getByLabelText("Email (required)")).toBeRequired();
    const password = screen.getByLabelText("Password (required)");
    expect(password).toHaveAttribute("minLength", "8");
    expect(password).toHaveAttribute("maxLength", "128");
    expect(password).toHaveAccessibleDescription("Between 8 and 128 characters");
    expect(screen.getByRole("link", { name: "I already have an account" })).toHaveAttribute(
      "href",
      "/sign-in",
    );
  });
});
