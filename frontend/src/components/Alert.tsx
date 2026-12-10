import type { ReactNode } from "react";

import { focusOnMount } from "./focus-on-mount";
import styles from "./form-controls.module.css";

/**
 * An error message that screen readers announce (role="alert") and that takes the focus,
 * so a keyboard User lands on it. To announce a new error, unmount it first (the forms
 * hide it while they're being sent).
 */
export function Alert({ children }: { children: ReactNode }) {
  return (
    <div role="alert" tabIndex={-1} ref={focusOnMount} className={styles.alert}>
      {children}
    </div>
  );
}
