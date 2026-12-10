import type { SelectHTMLAttributes } from "react";

import styles from "./form-controls.module.css";

type Option = { value: string; label: string };

type Props = SelectHTMLAttributes<HTMLSelectElement> & { options: Option[] };

/** A native select, styled like TextField's input. Whoever renders it provides the label. */
export function Select({ options, className, ...select }: Props) {
  return (
    <select className={`${styles.control} ${className ?? ""}`} {...select}>
      {options.map(({ value, label }) => (
        <option key={value} value={value}>
          {label}
        </option>
      ))}
    </select>
  );
}
