import { Panel } from "@/components/Panel";
import { Stack } from "@/components/Stack";
import { StatusBadge } from "@/components/StatusBadge";
import { Text } from "@/components/Text";
import { formatDateTime } from "@/lib/dates";
import { interviewStatusDisplay } from "@/lib/interview-status";

import type { InterviewItem } from "./queries";
import { awaitsOutcome } from "./rules";

type Props = { interviews: InterviewItem[]; timeZone: string; now: Date };

/**
 * A Job Application's Interviews (wireframe 3.1). A Server Component: dates are formatted
 * and compared with `now` on the server only (see lib/dates.ts). Read-only for now:
 * Schedule, Reschedule and the status changes come with the forms.
 */
export function InterviewList({ interviews, timeZone, now }: Props) {
  return (
    <section aria-labelledby="interviews-title">
      <Stack>
        <Text variant="heading" id="interviews-title">
          Interviews
        </Text>
        {interviews.length === 0 ? (
          <Text muted>No interviews yet.</Text>
        ) : (
          <Stack component="ul">
            {interviews.map((interview) => (
              <InterviewCard key={interview.id} {...{ interview, timeZone, now }} />
            ))}
          </Stack>
        )}
      </Stack>
    </section>
  );
}

function InterviewCard({
  interview,
  timeZone,
  now,
}: Omit<Props, "interviews"> & { interview: InterviewItem }) {
  return (
    <Panel component="li">
      <StatusBadge {...interviewStatusDisplay(interview.status)} />
      {/* The date heads each Interview, so a screen reader can jump between them. */}
      <Text component="h3" strong>
        {formatDateTime(interview.scheduledAt, timeZone, { withYear: true })}
      </Text>
      {awaitsOutcome(interview, now) && (
        <Text variant="label" muted>
          This date has passed. Did it take place?
        </Text>
      )}
    </Panel>
  );
}
