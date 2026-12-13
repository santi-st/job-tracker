import { LinkButton } from "@/components/Button";
import { Panel } from "@/components/Panel";
import { StatusBadge } from "@/components/StatusBadge";
import { Text } from "@/components/Text";
import { applicationStatusDisplay } from "@/lib/application-status";

import { submitDelete, submitStatus } from "./actions";
import { ChangeStatus } from "./ChangeStatus";
import { DeleteApplication } from "./DeleteApplication";
import type { ApplicationDetail } from "./queries";

/** The detail's summary panel (wireframe 3.1). */
export function ApplicationSummary({ application }: { application: ApplicationDetail }) {
  const { id, company, status, jobUrl, statusOptions } = application;
  return (
    // No visible heading in the wireframe, so the region is named with aria-label.
    <Panel component="section" aria-label="Summary">
      <StatusBadge {...applicationStatusDisplay(status)} />
      <Text muted>{company}</Text>
      {jobUrl && (
        // The name says it opens a new tab: nobody should be surprised by it.
        // rel: the posting's page gets no handle on this tab (noopener) and no referrer.
        <LinkButton href={jobUrl} target="_blank" rel="noopener noreferrer">
          Open job posting (new tab)
        </LinkButton>
      )}
      <ChangeStatus current={status} options={statusOptions} action={submitStatus.bind(null, id)} />
      <LinkButton href={`/applications/${id}/edit`} variant="secondary">
        Edit
      </LinkButton>
      <DeleteApplication action={submitDelete.bind(null, id)} />
    </Panel>
  );
}
