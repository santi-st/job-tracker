import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { submitEdit, submitNew } from "./actions";
import { initialFormState } from "./form-state";
import { createApplication, updateApplication } from "./mutations";

vi.mock("./mutations", () => ({ createApplication: vi.fn(), updateApplication: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const VALUES = { company: "Acme", position: "Dev", jobUrl: "https://a.example", status: "offer" };
const PREVIOUS = initialFormState({ company: "", position: "", jobUrl: "", status: "applied" });

function form(): FormData {
  const data = new FormData();
  data.set("company", VALUES.company);
  data.set("position", VALUES.position);
  data.set("job_url", VALUES.jobUrl);
  data.set("status", VALUES.status);
  return data;
}

beforeEach(() => vi.clearAllMocks());

describe("submitNew", () => {
  it("creates it, refreshes the list and opens its detail", async () => {
    vi.mocked(createApplication).mockResolvedValue({ id: 7 });

    await expect(submitNew(PREVIOUS, form())).rejects.toThrow("redirect:/applications/7");

    expect(createApplication).toHaveBeenCalledWith(VALUES);
    expect(revalidatePath).toHaveBeenCalledWith("/applications", "layout");
  });

  it("gives back what was typed, with the errors, as a new attempt", async () => {
    const failure = { error: null, fieldErrors: { company: "enter the company name." } };
    vi.mocked(createApplication).mockResolvedValue(failure);

    expect(await submitNew(PREVIOUS, form())).toEqual({ ...failure, values: VALUES, attempt: 1 });
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("submitEdit", () => {
  it("saves the one it was bound to and goes back to its detail", async () => {
    vi.mocked(updateApplication).mockResolvedValue({ id: 7 });

    await expect(submitEdit(7, PREVIOUS, form())).rejects.toThrow("redirect:/applications/7");

    expect(updateApplication).toHaveBeenCalledWith(7, VALUES);
  });
});
