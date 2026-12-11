import type { Tone } from "@/components/StatusBadge";
import type { components } from "@/lib/api/schema";

// Generated from the API: a status added there shows up here as a type error below.
export type ApplicationStatus = components["schemas"]["ApplicationStatus"];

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

// In lifecycle order (CONTEXT.md), for filters and legends.
export const APPLICATION_STATUSES = Object.keys(DISPLAY) as ApplicationStatus[];

export function applicationStatusDisplay(status: ApplicationStatus): StatusDisplay {
  return DISPLAY[status];
}
