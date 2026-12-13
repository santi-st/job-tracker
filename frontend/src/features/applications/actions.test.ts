import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { submitDelete, submitEdit, submitNew, submitStatus } from "./actions";
import { initialFormState } from "./form-state";
import { changeStatus, createApplication, deleteApplication, updateApplication } from "./mutations";

vi.mock("./mutations", () => ({
  changeStatus: vi.fn(),
  createApplication: vi.fn(),
  deleteApplication: vi.fn(),
  updateApplication: vi.fn(),
}));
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

describe("submitStatus", () => {
  it("saves the chosen status and refreshes the page it's on", async () => {
    vi.mocked(changeStatus).mockResolvedValue({ id: 7 });

    expect(await submitStatus(7, null, form())).toBeNull();

    expect(changeStatus).toHaveBeenCalledWith(7, "offer");
    expect(revalidatePath).toHaveBeenCalledWith("/applications", "layout");
  });

  it("refreshes an outdated page too, so it offers the right options", async () => {
    vi.mocked(changeStatus).mockResolvedValue({ error: "Old.", fieldErrors: {}, outdated: true });

    expect(await submitStatus(7, null, form())).toBe("Old.");

    expect(revalidatePath).toHaveBeenCalled();
  });

  it("leaves the page alone on any other failure", async () => {
    vi.mocked(changeStatus).mockResolvedValue({ error: "No server.", fieldErrors: {} });

    expect(await submitStatus(7, null, form())).toBe("No server.");

    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

describe("submitDelete", () => {
  it("deletes it and goes to the list, with no way back to the page that's gone", async () => {
    vi.mocked(deleteApplication).mockResolvedValue(null);

    await expect(submitDelete(7)).rejects.toThrow("redirect:/applications");

    expect(deleteApplication).toHaveBeenCalledWith(7);
    expect(revalidatePath).toHaveBeenCalledWith("/applications", "layout");
    expect(redirect).toHaveBeenCalledWith("/applications", "replace");
  });

  it("stays, with the reason, when it wasn't deleted", async () => {
    vi.mocked(deleteApplication).mockResolvedValue({ error: "No server.", fieldErrors: {} });

    expect(await submitDelete(7)).toBe("No server.");

    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
