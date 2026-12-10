import { useId, type InputHTMLAttributes } from "react";

import styles from "./form-controls.module.css";

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  name: string;
  hint?: string;
};

/** A labelled input. Any other input attribute (type, required, minLength…) passes through. */
export function TextField({ label, hint, ...input }: Props) {
  // useId: a unique id that is the same on the server and in the browser, so the HTML the
  // server sent and the one React builds on hydration match.
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className={styles.field}>
      <label htmlFor={id} className={styles.label}>
        {label}
      </label>
      <input
        id={id}
        className={styles.control}
        aria-describedby={hint ? hintId : undefined}
        {...input}
      />
      {hint && (
        <p id={hintId} className={styles.hint}>
          {hint}
        </p>
      )}
    </div>
  );
}
