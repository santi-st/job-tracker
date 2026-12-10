import Link from "next/link";

import { StatusBadge } from "@/components/StatusBadge";
import { applicationStatusDisplay } from "@/lib/application-status";
import { formatDateTime } from "@/lib/dates";

import styles from "./applications.module.css";
import type { ApplicationSummary } from "./queries";

type Props = { application: ApplicationSummary; timeZone: string };

// A Server Component (no "use client"): the date is formatted on the server only, so there
// is no hydration to disagree with it (see lib/dates.ts).
export function ApplicationCard({ application, timeZone }: Props) {
  const { id, position, company, status, nextInterviewAt } = application;
  return (
    // The whole card is one link, so it's one stop for the keyboard (wireframe 2.1).
    <Link href={`/applications/${id}`} className={styles.card}>
      <span className={styles.position}>{position}</span>
      <span className={styles.company}>{company}</span>
      {nextInterviewAt && (
        <span className={styles.next}>
          Next interview: {formatDateTime(nextInterviewAt, timeZone)}
        </span>
      )}
      <StatusBadge {...applicationStatusDisplay(status)} />
    </Link>
  );
}
