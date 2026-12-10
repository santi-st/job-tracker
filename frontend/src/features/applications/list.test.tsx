import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { ApplicationCard } from "./ApplicationCard";
import { ApplicationList } from "./ApplicationList";
import { ApplicationListSkeleton } from "./ApplicationListSkeleton";
import { listApplications, type ApplicationSummary } from "./queries";
import { StatusFilter } from "./StatusFilter";

vi.mock("./queries", () => ({ listApplications: vi.fn() }));
// next/form needs the App Router, which doesn't exist in a test: a plain <form> behaves
// the same for what's checked here (the method, the action and the fields).
vi.mock("next/form", () => ({
  default: ({ children, ...props }: { children: ReactNode; action: string }) => (
    <form {...props}>{children}</form>
  ),
}));

const ACME: ApplicationSummary = {
  id: 7,
  company: "Acme Data",
  position: "Senior Fullstack Engineer",
  status: "interviewing",
  nextInterviewAt: "2026-12-10T18:00:00Z",
};
const GLOBEX: ApplicationSummary = {
  id: 8,
  company: "Globex",
  position: "Backend Developer",
  status: "applied",
  nextInterviewAt: null,
};

describe("ApplicationCard", () => {
  it("is a single link to the detail, with what the wireframe shows", () => {
    render(<ApplicationCard application={ACME} timeZone="America/Argentina/Buenos_Aires" />);

    const link = screen.getByRole("link");
    expect(link).toHaveAttribute("href", "/applications/7");
    expect(within(link).getByText("Senior Fullstack Engineer")).toBeInTheDocument();
    expect(within(link).getByText("Acme Data")).toBeInTheDocument();
    expect(within(link).getByText("Interviewing")).toBeInTheDocument();
    expect(within(link).getByText("Next interview: Thu 10 Dec, 15:00")).toBeInTheDocument();
  });

  it("leaves the next interview out when there isn't one", () => {
    render(<ApplicationCard application={GLOBEX} timeZone="UTC" />);

    expect(screen.queryByText(/Next interview/)).not.toBeInTheDocument();
  });
});

// ApplicationList is an async Server Component: awaiting it gives the JSX it renders.
async function renderList(status?: ApplicationSummary["status"]) {
  render(await ApplicationList({ status }));
}

describe("ApplicationList", () => {
  it("shows a card per Job Application, in the API's order", async () => {
    vi.mocked(listApplications).mockResolvedValue([ACME, GLOBEX]);

    await renderList();

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/applications/7",
      "/applications/8",
    ]);
  });

  it("passes the filter to the query", async () => {
    vi.mocked(listApplications).mockResolvedValue([]);

    await renderList("offer");

    expect(listApplications).toHaveBeenCalledWith("offer");
  });

  it("explains an empty tracker (wireframe 2.2)", async () => {
    vi.mocked(listApplications).mockResolvedValue([]);

    await renderList();

    expect(screen.getByRole("heading", { name: "No Job Applications yet" })).toBeInTheDocument();
  });

  it("explains a filter with no results, and how to clear it (wireframe 2.3)", async () => {
    vi.mocked(listApplications).mockResolvedValue([]);

    await renderList("accepted");

    expect(screen.getByRole("heading", { name: "Nothing with this status" })).toBeInTheDocument();
    expect(screen.getByText("No Job Application is Accepted.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Clear filter" })).toHaveAttribute(
      "href",
      "/applications",
    );
  });
});

describe("StatusFilter", () => {
  it("is a GET form: the filter lives in the URL", () => {
    render(<StatusFilter current="offer" />);

    const select = screen.getByLabelText("Filter by status");
    expect(select.closest("form")).toHaveAttribute("action", "/applications");
    expect(select).toHaveAttribute("name", "status");
    expect(select).toHaveValue("offer");
  });

  it("offers 'All' and every status, with visible labels", () => {
    render(<StatusFilter />);

    const options = screen.getAllByRole("option").map((option) => option.textContent);
    expect(options).toEqual([
      "All",
      "Applied",
      "Interviewing",
      "Offer",
      "Accepted",
      "Rejected",
      "Withdrawn",
    ]);
    expect(screen.getByLabelText("Filter by status")).toHaveValue("");
  });
});

describe("ApplicationListSkeleton", () => {
  it("announces 'Loading' once", () => {
    render(<ApplicationListSkeleton />);

    expect(screen.getByRole("status")).toHaveAccessibleName("Loading Job Applications");
  });
});
