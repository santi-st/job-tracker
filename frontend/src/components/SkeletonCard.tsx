import styles from "./SkeletonCard.module.css";

// The line widths of the wireframe's skeleton (2.4).
const LINE_WIDTHS = [96, 240, 160];

/** A grey placeholder card. Decorative: whoever renders it announces the loading once. */
export function SkeletonCard() {
  return (
    <div className={styles.card} aria-hidden="true">
      {LINE_WIDTHS.map((width) => (
        <span key={width} className={styles.line} style={{ width }} />
      ))}
    </div>
  );
}
