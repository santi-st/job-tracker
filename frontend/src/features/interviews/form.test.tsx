import { fireEvent, render, screen } from "@testing-library/react";
import { useRouter } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { InterviewForm } from "./InterviewForm";
import { getInterview, listInterviews } from "./queries";
import { RescheduleInterview } from "./RescheduleInterview";
import { ScheduleInterview } from "./ScheduleInterview";

vi.mock("./queries", () => ({ getInterview: vi.fn(), listInterviews: vi.fn() }));
vi.mock("./actions", () => ({ submitSchedule: vi.fn(), submitReschedule: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-11T12:00:00Z"));
  vi.stubEnv("TIME_ZONE", "America/Argentina/Buenos_Aires");
});

describe("ScheduleInterview", () => {
  it("starts blank, in the User's time zone, and can be cancelled (wireframe 5.1)", async () => {
    vi.mocked(listInterviews).mockResolvedValue([]);

    render(await ScheduleInterview({ applicationId: 7 }));

    expect(screen.getByLabelText("Date (required)")).toHaveValue("");
    expect(screen.getByLabelText("Time (required)")).toHaveAccessibleDescription(
      "Your time zone: Buenos Aires (GMT-3)",
    );
    expect(screen.getByText(/it moves to Interviewing/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Schedule" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cancel" })).toHaveAttribute("href", "/applications/7");
  });

  it("is not found without its Job Application", async () => {
    vi.mocked(listInterviews).mockResolvedValue(null);

    await expect(ScheduleInterview({ applicationId: 7 })).rejects.toThrow("notFound");
  });
});

describe("RescheduleInterview", () => {
  const ids = { applicationId: 7, interviewId: 3 };

  it("starts with the saved date, and says which one it is (wireframe 5.2)", async () => {
    vi.mocked(getInterview).mockResolvedValue({
      id: 3,
      scheduledAt: "2026-12-11T01:30:00Z",
      status: "scheduled",
      statusOptions: [],
      canReschedule: true,
    });

    render(await RescheduleInterview(ids));

    expect(screen.getByLabelText("Date (required)")).toHaveValue("2026-12-10");
    expect(screen.getByLabelText("Time (required)")).toHaveValue("22:30");
    expect(screen.getByText("Currently: Thu 10 Dec 2026, 22:30.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save new date" })).toBeInTheDocument();
  });

  it("is not found when there's nothing to reschedule", async () => {
    vi.mocked(getInterview).mockResolvedValue(null);

    await expect(RescheduleInterview(ids)).rejects.toThrow("notFound");
  });
});

describe("InterviewForm", () => {
  const form = (action = vi.fn()) => (
    <InterviewForm
      action={action}
      initial={{ date: "2026-12-10", time: "" }}
      timeZoneLabel="UTC"
      help="Help."
      submitLabel="Schedule"
      pendingLabel="Scheduling…"
      cancelHref="/applications/7"
    />
  );

  it("points at the first wrong field and keeps the other", async () => {
    render(
      form(
        vi.fn(async (state) => ({
          ...state,
          fieldErrors: { time: "enter the time." },
          attempt: state.attempt + 1,
        })),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "Schedule" }));

    const time = await screen.findByLabelText("Time (required)", {
      selector: "[aria-invalid=true]",
    });
    expect(time).toHaveAccessibleDescription("Error: enter the time.");
    expect(time).toHaveFocus();
    expect(screen.getByLabelText("Date (required)")).toHaveValue("2026-12-10");
  });

  it("drops a cancelled draft on a new visit", () => {
    const { rerender } = render(form());
    fireEvent.change(screen.getByLabelText("Time (required)"), { target: { value: "10:00" } });

    vi.mocked(useRouter).mockReturnValue({ bfcacheId: "visit-2" } as ReturnType<typeof useRouter>);
    rerender(form());

    expect(screen.getByLabelText("Time (required)")).toHaveValue("");
  });
});
