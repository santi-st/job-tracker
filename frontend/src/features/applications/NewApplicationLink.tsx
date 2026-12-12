import { LinkButton } from "@/components/Button";

import styles from "./applications.module.css";

/** The way into the create form, above the list. */
export function NewApplicationLink() {
  return (
    <div className={styles.newLink}>
      <LinkButton href="/applications/new" variant="primary">
        New Job Application
      </LinkButton>
    </div>
  );
}
