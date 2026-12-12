import { LinkButton } from "@/components/Button";
import { CardGrid } from "@/components/CardGrid";
import { StatusMessage } from "@/components/StatusMessage";
import { applicationStatusDisplay, type ApplicationStatus } from "@/lib/application-status";
import { displayTimeZone } from "@/lib/dates";

import { ApplicationCard } from "./ApplicationCard";
import { listApplications } from "./queries";

type Props = { status?: ApplicationStatus };

/**
 * The cards, or why there are none. An async Server Component: it waits for the API on
 * the server. The page wraps it in <Suspense> with the skeleton as the fallback, so the
 * header and the filter show up right away (wireframe 2.4).
 */
export async function ApplicationList({ status }: Props) {
  const applications = await listApplications(status);

  if (applications.length === 0) {
    return status ? <NoResults status={status} /> : <EmptyTracker />;
  }
  const timeZone = displayTimeZone();
  return (
    <CardGrid component="ul">
      {applications.map((application) => (
        <li key={application.id}>
          <ApplicationCard application={application} timeZone={timeZone} />
        </li>
      ))}
    </CardGrid>
  );
}

// Wireframe 2.2. Its "New Job Application" button is the page's, always above the list: a
// second one here would be the same link twice.
function EmptyTracker() {
  return (
    <StatusMessage
      title="No Job Applications yet"
      text="Add the first one to follow its status and interviews."
    />
  );
}

// Wireframe 2.3.
function NoResults({ status }: { status: ApplicationStatus }) {
  return (
    <StatusMessage
      title="Nothing with this status"
      text={`No Job Application is ${applicationStatusDisplay(status).label}.`}
      action={<LinkButton href="/applications">Clear filter</LinkButton>}
    />
  );
}
