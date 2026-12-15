import { notFound } from "next/navigation";

import { displayTimeZone } from "@/lib/dates";
import { timeZoneLabel } from "@/lib/local-time";

import { submitSchedule } from "./actions";
import { InterviewForm } from "./InterviewForm";
import { listInterviews } from "./queries";

const HELP =
  "If the status is Applied, it moves to Interviewing. You can use a past date to record an interview that already took place.";

/** Wireframe 5.1. */
export async function ScheduleInterview({ applicationId }: { applicationId: number }) {
  // Only to know that the Job Application exists, before showing a form for it.
  if (!(await listInterviews(applicationId))) {
    notFound();
  }
  return (
    <InterviewForm
      action={submitSchedule.bind(null, applicationId)}
      initial={{ date: "", time: "" }}
      timeZoneLabel={timeZoneLabel(displayTimeZone(), new Date())}
      help={HELP}
      submitLabel="Schedule"
      pendingLabel="Scheduling…"
      cancelHref={`/applications/${applicationId}`}
    />
  );
}
