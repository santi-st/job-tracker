import { notFound } from "next/navigation";

import { Stack } from "@/components/Stack";
import { Text } from "@/components/Text";
import { TwoColumns } from "@/components/TwoColumns";
import { InterviewList } from "@/features/interviews/InterviewList";
import { listInterviews } from "@/features/interviews/queries";
import { NoteList } from "@/features/notes/NoteList";
import { listNotes } from "@/features/notes/queries";
import { displayTimeZone } from "@/lib/dates";

import { ApplicationSummary } from "./ApplicationSummary";
import { getApplication } from "./queries";

/**
 * One Job Application with its Interviews and Notes (wireframes 3.1 and D2). An async Server
 * Component; the page wraps it in <Suspense> with a skeleton.
 */
export async function ApplicationDetail({ id }: { id: number }) {
  // The requests start now and run side by side. Awaiting one before starting the next
  // would add their times up: a "waterfall".
  const [application, interviews, notes] = await Promise.all([
    getApplication(id),
    listInterviews(id),
    listNotes(id),
  ]);
  if (!application || !interviews || !notes) {
    notFound();
  }
  // Read after the requests: the current time is per request, and Next.js only allows it
  // once the page is known to be dynamic (the session cookie made it so).
  const now = new Date();
  const timeZone = displayTimeZone();
  return (
    <>
      <Text variant="title">{application.position}</Text>
      <TwoColumns
        first={<ApplicationSummary application={application} />}
        second={
          <Stack>
            <InterviewList
              applicationId={id}
              interviews={interviews}
              isClosed={application.isClosed}
              timeZone={timeZone}
              now={now}
            />
            <NoteList applicationId={id} notes={notes} timeZone={timeZone} />
          </Stack>
        }
      />
    </>
  );
}
