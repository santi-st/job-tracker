import type { InterviewStatus } from "@/lib/interview-status";

/**
 * A scheduled Interview whose date has passed: did it take place? The API never assumes
 * so (a past date doesn't make it completed, CONTEXT.md), so the screen asks the User.
 * `now` is a parameter so the rule is testable without mocking the clock.
 */
export function awaitsOutcome(
  interview: { status: InterviewStatus; scheduledAt: string },
  now: Date,
): boolean {
  return interview.status === "scheduled" && new Date(interview.scheduledAt) <= now;
}

export const CLOSED_MESSAGE = "This Job Application is closed: interviews can't be scheduled.";

/**
 * The statuses to offer: what the API allows, except completing one whose date hasn't come.
 * The API allows that too, but it can't have happened yet (wireframe 3.1).
 */
export function offeredStatuses(
  interview: { scheduledAt: string; statusOptions: readonly InterviewStatus[] },
  now: Date,
): InterviewStatus[] {
  const passed = new Date(interview.scheduledAt) <= now;
  return interview.statusOptions.filter((status) => status !== "completed" || passed);
}
