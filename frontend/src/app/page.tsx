import { StatusBadge } from "@/components/StatusBadge";
import { APPLICATION_STATUSES, applicationStatusDisplay } from "@/lib/application-status";

import styles from "./page.module.css";

// Placeholder home until sign in and the Job Applications list exist. It renders the
// status badges so the design tokens can be checked by eye.
export default function Home() {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Job Tracker</h1>
      <p className={styles.muted}>Frontend skeleton. Sign in and the list come next.</p>
      <ul className={styles.statuses}>
        {APPLICATION_STATUSES.map((status) => (
          <li key={status}>
            <StatusBadge {...applicationStatusDisplay(status)} />
          </li>
        ))}
      </ul>
    </main>
  );
}
