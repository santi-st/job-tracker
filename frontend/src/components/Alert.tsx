import type { ReactNode } from "react";

import styles from "./form-controls.module.css";

// A ref callback runs when the element is attached to the DOM: moving the focus there
// needs no useEffect. Defined outside the component so React sees the same function on
// every render and only calls it on mount, not on each re-render.
function focusOnMount(element: HTMLElement | null) {
  element?.focus();
}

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
