import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readSessionToken } from "@/features/auth/session";

import { apiAnswers } from "../../../test/api";

import type { ApplicationValues } from "./form-state";
import { changeStatus, createApplication, deleteApplication, updateApplication } from "./mutations";

vi.mock("@/features/auth/session", () => ({ readSessionToken: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const VALUES: ApplicationValues = {
  company: "Acme Data",
  position: "Senior Fullstack Engineer",
  jobUrl: " https://example.com/jobs/1 ",
  status: "interviewing",
};
const invalid = (...errors: { loc: string[]; type: string }[]) => ({
  code: "validation_error",
  detail: "Invalid input",
  errors: errors.map((error) => ({ ...error, msg: "for developers" })),
});

beforeEach(() => vi.mocked(readSessionToken).mockResolvedValue("jwt"));
afterEach(() => vi.unstubAllGlobals());

describe("createApplication", () => {
  it("sends every field and returns the new id", async () => {
    const fetch = apiAnswers(201, { id: 7 });

    expect(await createApplication(VALUES)).toEqual({ id: 7 });

    const request = fetch.mock.calls[0][0];
    expect(request.method).toBe("POST");
    expect(await request.json()).toEqual({
      company: "Acme Data",
      position: "Senior Fullstack Engineer",
      job_url: "https://example.com/jobs/1",
      status: "interviewing",
    });
  });

  it("sends a blank URL as none, not as an invalid one", async () => {
    const fetch = apiAnswers(201, { id: 7 });

    await createApplication({ ...VALUES, jobUrl: "  " });

    expect(await fetch.mock.calls[0][0].json()).toMatchObject({ job_url: null });
  });

  it("turns the API's validation errors into a message per field", async () => {
    apiAnswers(
      422,
      invalid(
        { loc: ["body", "company"], type: "string_too_short" },
        { loc: ["body", "position"], type: "string_too_long" },
        { loc: ["body", "job_url"], type: "url_parsing" },
      ),
    );

    expect(await createApplication(VALUES)).toEqual({
      error: null,
      fieldErrors: {
        company: "enter the company name.",
        position: "this position is too long.",
        jobUrl: "enter a full URL, starting with http:// or https://.",
      },
    });
  });

  it("still says something when the invalid field isn't one the form can point at", async () => {
    apiAnswers(422, invalid({ loc: ["body", "status"], type: "enum" }));

    expect(await createApplication(VALUES)).toEqual({
      error: "Something went wrong. Try again.",
      fieldErrors: {},
    });
  });

  it("reports an API failure without losing the form", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    expect(await createApplication(VALUES)).toMatchObject({
      error: "Something went wrong. Try again.",
    });
  });

  it("reports an unreachable API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    expect(await createApplication(VALUES)).toMatchObject({
      error: "Can't reach the server. Try again in a moment.",
    });
  });

  it("sends an expired session to sign in", async () => {
    apiAnswers(401, { code: "not_authenticated", detail: "Not authenticated" });

    await expect(createApplication(VALUES)).rejects.toThrow("redirect:/sign-in");
  });
});

describe("updateApplication", () => {
  it("changes that Job Application, leaving its status alone (it has its own screen)", async () => {
    const fetch = apiAnswers(200, { id: 7 });

    expect(await updateApplication(7, VALUES)).toEqual({ id: 7 });

    const request = fetch.mock.calls[0][0];
    expect(request.method).toBe("PATCH");
    expect(new URL(request.url).pathname).toBe("/applications/7");
    expect(await request.json()).toEqual({
      company: "Acme Data",
      position: "Senior Fullstack Engineer",
      job_url: "https://example.com/jobs/1",
    });
  });

  it("says so when it was deleted in the meantime", async () => {
    apiAnswers(404, { code: "job_application_not_found", detail: "Job Application not found" });

    expect(await updateApplication(7, VALUES)).toMatchObject({
      error: "This Job Application doesn't exist anymore.",
    });
  });
});

describe("changeStatus", () => {
  it("sends the status and nothing else", async () => {
    const fetch = apiAnswers(200, { id: 7 });

    expect(await changeStatus(7, "offer")).toEqual({ id: 7 });

    const request = fetch.mock.calls[0][0];
    expect(request.method).toBe("PATCH");
    expect(await request.json()).toEqual({ status: "offer" });
  });

  it("says the page is outdated when the API doesn't allow that change anymore", async () => {
    apiAnswers(409, { code: "invalid_status_transition", detail: "Can't go from x to y" });

    expect(await changeStatus(7, "offer")).toEqual({
      error: "The status had already changed. This is the current one.",
      fieldErrors: {},
      outdated: true,
    });
  });
});

describe("deleteApplication", () => {
  it("deletes that Job Application", async () => {
    const fetch = apiAnswers(204);

    expect(await deleteApplication(7)).toBeNull();

    const request = fetch.mock.calls[0][0];
    expect(request.method).toBe("DELETE");
    expect(new URL(request.url).pathname).toBe("/applications/7");
  });

  it("is fine with one that was already deleted: that's what the User wanted", async () => {
    apiAnswers(404, { code: "job_application_not_found", detail: "Job Application not found" });

    expect(await deleteApplication(7)).toBeNull();
  });

  it("reports an API failure", async () => {
    apiAnswers(500, { code: "internal_error", detail: "Internal server error" });

    expect(await deleteApplication(7)).toMatchObject({ error: "Something went wrong. Try again." });
  });

  it("reports an unreachable API", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("fetch failed")));

    expect(await deleteApplication(7)).toMatchObject({
      error: "Can't reach the server. Try again in a moment.",
    });
  });

  it("sends an expired session to sign in", async () => {
    apiAnswers(401, { code: "not_authenticated", detail: "Not authenticated" });

    await expect(deleteApplication(7)).rejects.toThrow("redirect:/sign-in");
  });
});
