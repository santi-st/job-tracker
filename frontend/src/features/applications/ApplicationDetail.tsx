import { notFound } from "next/navigation";

import { Text } from "@/components/Text";
import { TwoColumns } from "@/components/TwoColumns";
import { InterviewList } from "@/features/interviews/InterviewList";
import { listInterviews } from "@/features/interviews/queries";
import { displayTimeZone } from "@/lib/dates";

import { ApplicationSummary } from "./ApplicationSummary";
import { getApplication } from "./queries";

/**
 * One Job Application with its Interviews (wireframes 3.1 and D2). An async Server
 * Component; the page wraps it in <Suspense> with a skeleton.
 */
export async function ApplicationDetail({ id }: { id: number }) {
  // Both requests start now and run side by side. Awaiting one before starting the other
  // would add their times up: a "waterfall".
  const [application, interviews] = await Promise.all([getApplication(id), listInterviews(id)]);
  if (!application || !interviews) {
    notFound();
  }
  // Read after the requests: the current time is per request, and Next.js only allows it
  // once the page is known to be dynamic (the session cookie made it so).
  const now = new Date();
  return (
    <>
      <Text variant="title">{application.position}</Text>
      <TwoColumns
        first={<ApplicationSummary application={application} />}
        second={
          <InterviewList
            applicationId={id}
            interviews={interviews}
            isClosed={application.isClosed}
            timeZone={displayTimeZone()}
            now={now}
          />
        }
      />
    </>
  );
}
