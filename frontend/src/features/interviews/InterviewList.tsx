import { LinkButton } from "@/components/Button";
import { Panel } from "@/components/Panel";
import { Stack } from "@/components/Stack";
import { StatusBadge } from "@/components/StatusBadge";
import { Text } from "@/components/Text";
import { formatDateTime } from "@/lib/dates";
import { interviewStatusDisplay } from "@/lib/interview-status";

import { submitInterviewStatus } from "./actions";
import { InterviewActions } from "./InterviewActions";
import type { InterviewItem } from "./queries";
import { awaitsOutcome, CLOSED_MESSAGE, offeredStatuses } from "./rules";

type Props = {
  applicationId: number;
  interviews: InterviewItem[];
  /** Its Job Application is in a final status: only the history is left (wireframe 3.2). */
  isClosed: boolean;
  timeZone: string;
  now: Date;
};

/**
 * A Job Application's Interviews (wireframe 3.1). A Server Component: dates are formatted
 * and compared with `now` on the server only (see lib/dates.ts). What each Interview
 * allows comes from the API.
 */
export function InterviewList({ interviews, ...context }: Props) {
  const { applicationId, isClosed } = context;
  return (
    <section aria-labelledby="interviews-title">
      <Stack>
        <Text variant="heading" id="interviews-title">
          Interviews
        </Text>
        {isClosed ? (
          <Text muted>{CLOSED_MESSAGE}</Text>
        ) : (
          <div>
            <LinkButton href={`/applications/${applicationId}/interviews/new`} variant="primary">
              Schedule interview
            </LinkButton>
          </div>
        )}
        {interviews.length === 0 ? (
          !isClosed && <Text muted>No interviews yet.</Text>
        ) : (
          <Stack component="ul">
            {interviews.map((interview) => (
              <InterviewCard key={interview.id} interview={interview} {...context} />
            ))}
          </Stack>
        )}
      </Stack>
    </section>
  );
}

function InterviewCard({
  applicationId,
  interview,
  timeZone,
  now,
}: Omit<Props, "interviews"> & { interview: InterviewItem }) {
  const date = formatDateTime(interview.scheduledAt, timeZone, { withYear: true });
  return (
    <Panel component="li">
      <StatusBadge {...interviewStatusDisplay(interview.status)} />
      {/* The date heads each Interview, so a screen reader can jump between them. */}
      <Text component="h3" strong>
        {date}
      </Text>
      {awaitsOutcome(interview, now) && (
        <Text variant="label" muted>
          This date has passed. Did it take place?
        </Text>
      )}
      <InterviewActions
        date={date}
        current={interview.status}
        options={offeredStatuses(interview, now)}
        rescheduleHref={
          interview.canReschedule
            ? `/applications/${applicationId}/interviews/${interview.id}/edit`
            : null
        }
        action={submitInterviewStatus.bind(null, { applicationId, interviewId: interview.id })}
      />
    </Panel>
  );
}
