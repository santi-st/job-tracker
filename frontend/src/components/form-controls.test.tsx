import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Alert } from "./Alert";
import { Button, LinkButton } from "./Button";
import { Select } from "./Select";
import { SelectField } from "./SelectField";
import { TextField } from "./TextField";

describe("TextField", () => {
  it("is found by its label, so the label is really attached to the input", () => {
    render(<TextField label="Email" name="email" type="email" />);

    expect(screen.getByLabelText("Email")).toHaveAttribute("name", "email");
  });

  it("links the hint to the input, so screen readers read it too", () => {
    render(<TextField label="Password" name="password" hint="Between 8 and 128 characters" />);

    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      "Between 8 and 128 characters",
    );
  });

  it("passes input attributes through", () => {
    render(<TextField label="Email" name="email" required defaultValue="ana@example.com" />);

    const input = screen.getByLabelText("Email");
    expect(input).toBeRequired();
    expect(input).toHaveValue("ana@example.com");
  });

  it("is a labelled textarea when it has rows", () => {
    render(<TextField label="Note" name="body" rows={3} defaultValue={"One\nTwo"} />);

    const field = screen.getByLabelText("Note");
    expect(field.tagName).toBe("TEXTAREA");
    expect(field).toHaveValue("One\nTwo");
  });
});

describe("TextField with an error", () => {
  it("is invalid and described by the error, which takes the hint's place", () => {
    render(<TextField label="URL" name="url" hint="Starts with https://" error="enter a URL." />);

    const input = screen.getByLabelText("URL");
    expect(input).toBeInvalid();
    expect(input).toHaveAccessibleDescription("Error: enter a URL.");
  });
});

describe("SelectField", () => {
  it("is a select found by its label", () => {
    render(<SelectField label="Status" name="status" options={[{ value: "a", label: "First" }]} />);

    expect(screen.getByRole("combobox", { name: "Status" })).toHaveValue("a");
  });
});

describe("Select", () => {
  it("renders the options in order, with the given one selected", () => {
    render(
      <>
        <label htmlFor="status">Status</label>
        <Select
          id="status"
          name="status"
          defaultValue="b"
          options={[
            { value: "a", label: "First" },
            { value: "b", label: "Second" },
          ]}
        />
      </>,
    );

    const select = screen.getByLabelText("Status");
    expect(select).toHaveValue("b");
    expect(screen.getAllByRole("option").map((option) => option.textContent)).toEqual([
      "First",
      "Second",
    ]);
  });
});

describe("Alert", () => {
  it("is announced and takes the focus when it appears", () => {
    render(<Alert>Incorrect email or password.</Alert>);

    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("Incorrect email or password.");
    expect(alert).toHaveFocus();
  });
});

describe("Button", () => {
  it("is primary unless told otherwise", () => {
    render(<Button type="submit">Sign in</Button>);

    expect(screen.getByRole("button", { name: "Sign in" })).toHaveClass("MuiButton-contained");
  });

  it("is a plain text button as ghost", () => {
    render(<Button variant="ghost">Sign out</Button>);

    expect(screen.getByRole("button", { name: "Sign out" })).toHaveClass("MuiButton-text");
  });

  it("can look like a button while being a link", () => {
    render(<LinkButton href="/register">Create an account</LinkButton>);

    const link = screen.getByRole("link", { name: "Create an account" });
    expect(link).toHaveAttribute("href", "/register");
    expect(link).toHaveClass("MuiButton-text");
  });
});
