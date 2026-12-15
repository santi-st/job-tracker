import { fireEvent, render, screen } from "@testing-library/react";
import { useRouter } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApplicationForm } from "./ApplicationForm";
import { EditApplication } from "./EditApplication";
import type { ApplicationFormState } from "./form-state";
import { NewApplication } from "./NewApplication";
import { getApplication } from "./queries";

vi.mock("./queries", () => ({ getApplication: vi.fn() }));
vi.mock("./actions", () => ({ submitNew: vi.fn(), submitEdit: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const EMPTY = { company: "", position: "", jobUrl: "", status: "applied" };

// Answers as the real action does: what was typed comes back with the errors.
function failingAction(failure: Pick<ApplicationFormState, "error" | "fieldErrors">) {
  return async (previous: ApplicationFormState, form: FormData): Promise<ApplicationFormState> => ({
    ...failure,
    attempt: previous.attempt + 1,
    values: {
      company: String(form.get("company")),
      position: String(form.get("position")),
      jobUrl: String(form.get("job_url")),
      status: String(form.get("status")),
    },
  });
}

function renderForm(
  action: (s: ApplicationFormState, f: FormData) => Promise<ApplicationFormState>,
) {
  render(
    <ApplicationForm
      action={action}
      initial={EMPTY}
      submitLabel="Create"
      pendingLabel="Creating…"
      cancelHref="/applications"
    />,
  );
}

beforeEach(() => vi.clearAllMocks());

describe("ApplicationForm", () => {
  it("points at the first invalid field, with its error linked to it (wireframe 4.2)", async () => {
    renderForm(
      failingAction({
        error: null,
        fieldErrors: { position: "enter the position.", jobUrl: "enter a full URL." },
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    const position = await screen.findByRole("textbox", {
      name: "Position (required)",
      description: "Error: enter the position.",
    });
    expect(position).toBeInvalid();
    expect(position).toHaveFocus();
    expect(screen.getByLabelText("Company (required)")).toBeValid();
  });

  it("keeps everything typed after an error, the status included", async () => {
    renderForm(failingAction({ error: "Something went wrong. Try again.", fieldErrors: {} }));
    fireEvent.change(screen.getByLabelText("Company (required)"), { target: { value: "Acme" } });
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "offer" } });

    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Something went wrong. Try again.");
    expect(screen.getByLabelText("Company (required)")).toHaveValue("Acme");
    expect(screen.getByLabelText("Status")).toHaveValue("offer");
  });

  it("can't be sent twice while it's being sent", async () => {
    renderForm(() => new Promise(() => {}));

    fireEvent.click(screen.getByRole("button", { name: "Create" }));

    expect(await screen.findByRole("button", { name: "Creating…" })).toBeDisabled();
  });
});

// Next.js keeps a visited page mounted but hidden, so coming back to it is a re-render, not
// a new mount: without a reset, the fields would keep what they had.
describe("coming back to the form", () => {
  const form = (company: string) => (
    <ApplicationForm
      action={vi.fn()}
      initial={{ ...EMPTY, company }}
      submitLabel="Save changes"
      pendingLabel="Saving…"
      cancelHref="/applications/7"
    />
  );

  it("shows what's saved now, not what was saved the first time", () => {
    const { rerender } = render(form("Acme"));

    rerender(form("Acme Data"));

    expect(screen.getByLabelText("Company (required)")).toHaveValue("Acme Data");
  });

  it("drops a cancelled draft on a new visit", () => {
    const { rerender } = render(form("Acme"));
    fireEvent.change(screen.getByLabelText("Company (required)"), { target: { value: "Draft" } });

    vi.mocked(useRouter).mockReturnValue({ bfcacheId: "visit-2" } as ReturnType<typeof useRouter>);
    rerender(form("Acme"));

    expect(screen.getByLabelText("Company (required)")).toHaveValue("Acme");
  });
});

describe("NewApplication", () => {
  it("starts empty, as Applied, and can be cancelled (wireframe 4.1)", () => {
    render(<NewApplication />);

    expect(screen.getByLabelText("Company (required)")).toHaveValue("");
    expect(screen.getByLabelText("Status")).toHaveValue("applied");
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/applications");
  });
});

describe("EditApplication", () => {
  it("starts with what's saved, without the status (wireframe 4.3)", async () => {
    vi.mocked(getApplication).mockResolvedValue({
      id: 7,
      company: "Acme",
      position: "Dev",
      status: "offer",
      jobUrl: null,
      statusOptions: [],
      isClosed: true,
    });

    render(await EditApplication({ id: 7 }));

    expect(screen.getByLabelText("Company (required)")).toHaveValue("Acme");
    expect(screen.getByLabelText("Job posting URL (optional)")).toHaveValue("");
    expect(screen.queryByLabelText("Status")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/applications/7");
  });

  it("is not found when there's nothing to edit", async () => {
    vi.mocked(getApplication).mockResolvedValue(null);

    await expect(EditApplication({ id: 7 })).rejects.toThrow("notFound");
  });
});
