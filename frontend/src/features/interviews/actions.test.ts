import { revalidatePath } from "next/cache";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { submitInterviewStatus, submitReschedule, submitSchedule } from "./actions";
import { changeInterviewStatus, rescheduleInterview, scheduleInterview } from "./mutations";

vi.mock("./mutations", () => ({
  changeInterviewStatus: vi.fn(),
  rescheduleInterview: vi.fn(),
  scheduleInterview: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const VALUES = { date: "2026-12-10", time: "15:00" };
const PREVIOUS = { error: null, fieldErrors: {}, values: { date: "", time: "" }, attempt: 0 };

function form(): FormData {
  const data = new FormData();
  data.set("date", VALUES.date);
  data.set("time", VALUES.time);
  return data;
}

beforeEach(() => vi.clearAllMocks());

describe("submitSchedule", () => {
  it("saves it, refreshes the pages and goes back to the Job Application", async () => {
    vi.mocked(scheduleInterview).mockResolvedValue(null);

    await expect(submitSchedule(7, PREVIOUS, form())).rejects.toThrow("redirect:/applications/7");

    expect(scheduleInterview).toHaveBeenCalledWith(7, VALUES);
    expect(revalidatePath).toHaveBeenCalledWith("/applications", "layout");
  });

  it("gives back what was typed, with the errors, as a new attempt", async () => {
    const failure = { error: null, fieldErrors: { time: "enter the time." } };
    vi.mocked(scheduleInterview).mockResolvedValue(failure);

    expect(await submitSchedule(7, PREVIOUS, form())).toEqual({
      ...failure,
      values: VALUES,
      attempt: 1,
    });
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("refreshes pages that turned out to be outdated", async () => {
    const failure = { error: "Closed.", fieldErrors: {}, outdated: true };
    vi.mocked(scheduleInterview).mockResolvedValue(failure);

    await submitSchedule(7, PREVIOUS, form());

    expect(revalidatePath).toHaveBeenCalled();
  });
});

describe("submitReschedule", () => {
  it("saves the one it was bound to and goes back to its Job Application", async () => {
    vi.mocked(rescheduleInterview).mockResolvedValue(null);
    const ids = { applicationId: 7, interviewId: 3 };

    await expect(submitReschedule(ids, PREVIOUS, form())).rejects.toThrow(
      "redirect:/applications/7",
    );

    expect(rescheduleInterview).toHaveBeenCalledWith(ids, VALUES);
  });
});

describe("submitInterviewStatus", () => {
  const ids = { applicationId: 7, interviewId: 3 };
  const pressed = (status: string) => {
    const data = new FormData();
    data.set("status", status);
    return data;
  };

  it("saves the pressed status and refreshes the page it's on", async () => {
    vi.mocked(changeInterviewStatus).mockResolvedValue(null);

    expect(await submitInterviewStatus(ids, null, pressed("cancelled"))).toBeNull();

    expect(changeInterviewStatus).toHaveBeenCalledWith(ids, "cancelled");
    expect(revalidatePath).toHaveBeenCalledWith("/applications", "layout");
  });

  it("refreshes an outdated page too, so it shows how the interview is now", async () => {
    vi.mocked(changeInterviewStatus).mockResolvedValue({
      error: "Old.",
      fieldErrors: {},
      outdated: true,
    });

    expect(await submitInterviewStatus(ids, null, pressed("cancelled"))).toBe("Old.");

    expect(revalidatePath).toHaveBeenCalled();
  });

  it("leaves the page alone on any other failure", async () => {
    vi.mocked(changeInterviewStatus).mockResolvedValue({ error: "No server.", fieldErrors: {} });

    expect(await submitInterviewStatus(ids, null, pressed("cancelled"))).toBe("No server.");

    expect(revalidatePath).not.toHaveBeenCalled();
  });
});
