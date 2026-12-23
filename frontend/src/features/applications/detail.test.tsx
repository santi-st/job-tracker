import { cleanup, render, screen, within } from "@testing-library/react";
import { notFound } from "next/navigation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listInterviews, type InterviewItem } from "@/features/interviews/queries";
import { listNotes } from "@/features/notes/queries";

import { ApplicationDetail } from "./ApplicationDetail";
import { ApplicationDetailSkeleton } from "./ApplicationDetailSkeleton";
import { getApplication, type ApplicationDetail as Detail } from "./queries";

vi.mock("./queries", () => ({ getApplication: vi.fn() }));
vi.mock("@/features/interviews/queries", () => ({ listInterviews: vi.fn() }));
vi.mock("@/features/interviews/actions", () => ({ submitInterviewStatus: vi.fn() }));
vi.mock("@/features/notes/queries", () => ({ listNotes: vi.fn() }));
vi.mock("@/features/notes/actions", () => ({
  submitDeleteNote: vi.fn(),
  submitEditNote: vi.fn(),
  submitNewNote: vi.fn(),
}));
vi.mock("./actions", () => ({ submitDelete: vi.fn(), submitStatus: vi.fn() }));
vi.mock("next/navigation", () => import("../../../test/next-navigation"));

const ACME: Detail = {
  id: 7,
  company: "Acme Data",
  position: "Senior Fullstack Engineer",
  status: "interviewing",
  jobUrl: "https://example.com/jobs/1",
  statusOptions: [{ status: "offer", isFinal: false }],
  isClosed: false,
};
const CLOSED: Detail = { ...ACME, status: "rejected", statusOptions: [], isClosed: true };
const NOW = new Date("2026-12-11T12:00:00Z");
const SCHEDULED: Pick<InterviewItem, "status" | "statusOptions" | "canReschedule"> = {
  status: "scheduled",
  statusOptions: ["completed", "cancelled"],
  canReschedule: true,
};
const UPCOMING: InterviewItem = { id: 3, scheduledAt: "2026-12-12T18:00:00Z", ...SCHEDULED };
const PAST: InterviewItem = { id: 2, scheduledAt: "2026-11-30T14:00:00Z", ...SCHEDULED };
const DONE: InterviewItem = {
  id: 1,
  scheduledAt: "2026-11-20T13:00:00Z",
  status: "completed",
  statusOptions: ["scheduled"],
  canReschedule: false,
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.stubEnv("TIME_ZONE", "America/Argentina/Buenos_Aires");
  vi.mocked(getApplication).mockResolvedValue(ACME);
  vi.mocked(listInterviews).mockResolvedValue([UPCOMING, PAST, DONE]);
  vi.mocked(listNotes).mockResolvedValue([]);
});

// An async Server Component: awaiting it gives the JSX it renders.
async function renderDetail(id = 7) {
  render(await ApplicationDetail({ id }));
}

describe("ApplicationDetail", () => {
  it("is titled by the position, with the company and status in its summary (wireframe 3.1)", async () => {
    await renderDetail();

    expect(
      screen.getByRole("heading", { level: 1, name: "Senior Fullstack Engineer" }),
    ).toBeInTheDocument();
    const summary = screen.getByRole("region", { name: "Summary" });
    expect(within(summary).getByText("Acme Data")).toBeInTheDocument();
    expect(within(summary).getByText("Interviewing")).toBeInTheDocument();
  });

  it("asks for the Job Application, its Interviews and its Notes at the same time", async () => {
    await renderDetail();

    expect(getApplication).toHaveBeenCalledWith(7);
    expect(listInterviews).toHaveBeenCalledWith(7);
    expect(listNotes).toHaveBeenCalledWith(7);
  });

  it("opens the job posting in a new tab, and says so", async () => {
    await renderDetail();

    const posting = screen.getByRole("link", { name: "Open job posting (new tab)" });
    expect(posting).toHaveAttribute("href", "https://example.com/jobs/1");
    expect(posting).toHaveAttribute("target", "_blank");
    expect(posting).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("links to its edit form", async () => {
    await renderDetail();

    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/applications/7/edit",
    );
  });

  it("once it's closed (wireframe 3.2) it can be deleted, but its status can't change", async () => {
    await renderDetail();
    expect(screen.getByRole("button", { name: "Change status" })).toBeInTheDocument();
    cleanup();

    vi.mocked(getApplication).mockResolvedValue(CLOSED);
    await renderDetail();

    expect(screen.queryByRole("button", { name: "Change status" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Delete" })).toBeInTheDocument();
  });

  it("has no posting link when there's no URL", async () => {
    vi.mocked(getApplication).mockResolvedValue({ ...ACME, jobUrl: null });

    await renderDetail();

    expect(screen.queryByRole("link", { name: /job posting/ })).not.toBeInTheDocument();
  });

  it("lists the Interviews newest first, with the year and in the User's time zone", async () => {
    await renderDetail();

    const interviews = within(screen.getByRole("region", { name: "Interviews" }));
    const items = interviews.getAllByRole("listitem");
    expect(
      items.map((item) => within(item).getByRole("heading", { level: 3 }).textContent),
    ).toEqual(["Sat 12 Dec 2026, 15:00", "Mon 30 Nov 2026, 11:00", "Fri 20 Nov 2026, 10:00"]);
    expect(within(items[2]).getByText("Completed")).toBeInTheDocument();
  });

  it("asks whether a past scheduled Interview took place, and only that one", async () => {
    await renderDetail();

    const hints = screen.getAllByText("This date has passed. Did it take place?");
    expect(hints).toHaveLength(1);
    expect(hints[0].closest("li")).toHaveTextContent("Mon 30 Nov 2026");
  });

  it("can schedule another Interview, and reschedule the scheduled ones", async () => {
    await renderDetail();

    const interviews = within(screen.getByRole("region", { name: "Interviews" }));
    expect(interviews.getByRole("link", { name: "Schedule interview" })).toHaveAttribute(
      "href",
      "/applications/7/interviews/new",
    );
    // Each link says which one: a list of links that all say "Reschedule" is no help.
    const links = interviews.getAllByRole("link", { name: /^Reschedule/ });
    expect(
      links.map((link) => [link.getAttribute("aria-label"), link.getAttribute("href")]),
    ).toEqual([
      ["Reschedule Sat 12 Dec 2026, 15:00", "/applications/7/interviews/3/edit"],
      ["Reschedule Mon 30 Nov 2026, 11:00", "/applications/7/interviews/2/edit"],
    ]);
  });

  it("offers each Interview's actions, as the API allows them", async () => {
    await renderDetail();

    const [upcoming, past, done] = screen.getAllByRole("listitem");
    // Buttons and links together, in the order they're shown.
    const names = (item: HTMLElement) =>
      [...item.querySelectorAll("a, button")].map((element) => element.textContent);
    expect(names(upcoming)).toEqual(["Reschedule", "Cancel interview"]);
    expect(names(past)).toEqual(["Mark as completed", "Reschedule", "Cancel interview"]);
    expect(names(done)).toEqual(["Set back to scheduled"]);
  });

  it("only shows the history once it's closed, and says why (wireframe 3.2)", async () => {
    vi.mocked(getApplication).mockResolvedValue(CLOSED);
    // What the API answers for a closed one: nothing goes back to scheduled.
    vi.mocked(listInterviews).mockResolvedValue([
      { ...DONE, statusOptions: [] },
      { ...PAST, statusOptions: ["completed", "cancelled"], canReschedule: false },
    ]);

    await renderDetail();

    const interviews = within(screen.getByRole("region", { name: "Interviews" }));
    expect(
      interviews.getByText("This Job Application is closed: interviews can't be scheduled."),
    ).toBeInTheDocument();
    expect(interviews.queryByRole("link")).not.toBeInTheDocument();
    // A past one can still be marked: it may have happened before it was closed.
    expect(interviews.getAllByRole("button").map((button) => button.textContent)).toEqual([
      "Mark as completed",
      "Cancel interview",
    ]);
  });

  it("says so when there are no Interviews yet", async () => {
    vi.mocked(listInterviews).mockResolvedValue([]);

    await renderDetail();

    expect(screen.getByText("No interviews yet.")).toBeInTheDocument();
  });

  it.each([
    ["the Job Application", () => vi.mocked(getApplication).mockResolvedValue(null)],
    ["its Interviews", () => vi.mocked(listInterviews).mockResolvedValue(null)],
    ["its Notes", () => vi.mocked(listNotes).mockResolvedValue(null)],
  ])("is not found when the API doesn't find %s", async (_, arrange) => {
    arrange();

    await expect(renderDetail()).rejects.toThrow("notFound");
    expect(notFound).toHaveBeenCalled();
  });
});

describe("ApplicationDetail's Notes", () => {
  it("can be added to a closed Job Application: that's when the feedback arrives", async () => {
    vi.mocked(getApplication).mockResolvedValue(CLOSED);

    await renderDetail();

    const notes = within(screen.getByRole("region", { name: "Notes" }));
    expect(notes.getByRole("button", { name: "Add note" })).toBeEnabled();
  });
});

describe("ApplicationDetailSkeleton", () => {
  it("announces 'Loading' once", () => {
    render(<ApplicationDetailSkeleton />);

    expect(screen.getByRole("status")).toHaveAccessibleName("Loading Job Application");
  });
});
