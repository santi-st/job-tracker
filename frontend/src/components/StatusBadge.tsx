import styles from "./StatusBadge.module.css";

// The design's soft-background/dark-text pairs (design/figma-plugin/src/tokens.ts).
export type Tone = "blue" | "violet" | "amber" | "green" | "red" | "gray";

type Props = {
  label: string;
  tone: Tone;
};

/** A status pill. Generic on purpose: it knows labels and tones, not Job Applications. */
export function StatusBadge({ label, tone }: Props) {
  return (
    <span className={styles.badge} data-tone={tone}>
      {label}
    </span>
  );
}
