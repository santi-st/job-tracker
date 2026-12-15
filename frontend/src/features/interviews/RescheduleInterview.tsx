import { notFound } from "next/navigation";

import { displayTimeZone, formatDateTime } from "@/lib/dates";
import { timeZoneLabel, toLocalFields } from "@/lib/local-time";

import { submitReschedule } from "./actions";
import type { InterviewIds } from "./form-state";
import { InterviewForm } from "./InterviewForm";
import { getInterview } from "./queries";

/** Wireframe 5.2: the form, filled with the saved date. */
export async function RescheduleInterview(ids: InterviewIds) {
  const interview = await getInterview(ids);
  if (!interview) {
    notFound();
  }
  const timeZone = displayTimeZone();
  const current = formatDateTime(interview.scheduledAt, timeZone, { withYear: true });
  return (
    <InterviewForm
      action={submitReschedule.bind(null, ids)}
      initial={toLocalFields(interview.scheduledAt, timeZone)}
      timeZoneLabel={timeZoneLabel(timeZone, new Date())}
      help={`Currently: ${current}.`}
      submitLabel="Save new date"
      pendingLabel="Saving…"
      cancelHref={`/applications/${ids.applicationId}`}
    />
  );
}
