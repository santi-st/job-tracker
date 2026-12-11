import type { Tone } from "@/components/StatusBadge";
import type { components } from "@/lib/api/schema";

// Generated from the API: a status added there is a type error here until it has a label.
export type InterviewStatus = components["schemas"]["InterviewStatus"];

type StatusDisplay = { label: string; tone: Tone };

const DISPLAY: Record<InterviewStatus, StatusDisplay> = {
  scheduled: { label: "Scheduled", tone: "blue" },
  completed: { label: "Completed", tone: "green" },
  cancelled: { label: "Cancelled", tone: "gray" },
};

export function interviewStatusDisplay(status: InterviewStatus): StatusDisplay {
  return DISPLAY[status];
}
