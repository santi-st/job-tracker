import Form from "next/form";

import { Button } from "@/components/Button";
import { Select } from "@/components/Select";
import {
  APPLICATION_STATUSES,
  applicationStatusDisplay,
  type ApplicationStatus,
} from "@/lib/application-status";

import styles from "./applications.module.css";

// "All" sends an empty status, which the page reads as no filter.
const OPTIONS = [
  { value: "", label: "All" },
  ...APPLICATION_STATUSES.map((status) => ({
    value: status,
    label: applicationStatusDisplay(status).label,
  })),
];

/**
 * A GET form: submitting it goes to /applications?status=offer, so the filter lives in the
 * URL (shareable, survives a reload, the back button undoes it). next/form turns the
 * submit into a client-side navigation when JavaScript is there, and it's a plain form
 * when it isn't. An explicit button instead of filtering on change: changing a select
 * shouldn't move a keyboard User somewhere else on its own.
 */
export function StatusFilter({ current }: { current?: ApplicationStatus }) {
  return (
    <Form action="/applications" className={styles.filter}>
      <label htmlFor="status-filter" className={styles.filterLabel}>
        Filter by status
      </label>
      <div className={styles.filterRow}>
        <Select
          id="status-filter"
          name="status"
          defaultValue={current ?? ""}
          options={OPTIONS}
          className={styles.select}
        />
        <Button type="submit" variant="ghost">
          Apply
        </Button>
      </div>
    </Form>
  );
}
