import type { ReactNode } from "react";

import { focusOnMount } from "./focus-on-mount";
import styles from "./StatusMessage.module.css";

type Props = {
  title: string;
  text: string;
  action?: ReactNode;
  /** An error is announced and takes the focus; an empty state stays quiet. */
  isError?: boolean;
};

/** A panel that replaces content that isn't there: empty, no results, or failed to load. */
export function StatusMessage({ title, text, action, isError = false }: Props) {
  const errorProps = isError ? { role: "alert", tabIndex: -1, ref: focusOnMount } : {};
  return (
    <section className={styles.message} {...errorProps}>
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.text}>{text}</p>
      {action}
    </section>
  );
}
