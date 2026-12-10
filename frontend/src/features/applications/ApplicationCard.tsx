import { CardLink } from "@/components/CardLink";
import { StatusBadge } from "@/components/StatusBadge";
import { Text } from "@/components/Text";
import { applicationStatusDisplay } from "@/lib/application-status";
import { formatDateTime } from "@/lib/dates";

import type { ApplicationSummary } from "./queries";

type Props = { application: ApplicationSummary; timeZone: string };

// A Server Component (no "use client"): the date is formatted on the server only, so there
// is no hydration to disagree with it (see lib/dates.ts).
export function ApplicationCard({ application, timeZone }: Props) {
  const { id, position, company, status, nextInterviewAt } = application;
  return (
    // The whole card is one link, so it's one stop for the keyboard (wireframe 2.1).
    <CardLink href={`/applications/${id}`}>
      <Text component="span" strong>
        {position}
      </Text>
      <Text component="span" muted>
        {company}
      </Text>
      {nextInterviewAt && (
        <Text variant="label" component="span" muted>
          Next interview: {formatDateTime(nextInterviewAt, timeZone)}
        </Text>
      )}
      <StatusBadge {...applicationStatusDisplay(status)} />
    </CardLink>
  );
}
