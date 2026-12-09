import type { Tone } from "@/components/StatusBadge";

// The API's closed set of Job Application Statuses (CONTEXT.md), in lifecycle order.
export const APPLICATION_STATUSES = [
  "applied",
  "interviewing",
  "offer",
  "accepted",
  "rejected",
  "withdrawn",
] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

type StatusDisplay = { label: string; tone: Tone };

// One place maps API values to what the User sees: a new status that's missing here is
// a type error (Record needs every key), not a blank badge.
const DISPLAY: Record<ApplicationStatus, StatusDisplay> = {
  applied: { label: "Applied", tone: "blue" },
  interviewing: { label: "Interviewing", tone: "violet" },
  offer: { label: "Offer", tone: "amber" },
  accepted: { label: "Accepted", tone: "green" },
  rejected: { label: "Rejected", tone: "red" },
  withdrawn: { label: "Withdrawn", tone: "gray" },
};

export function applicationStatusDisplay(status: ApplicationStatus): StatusDisplay {
  return DISPLAY[status];
}
