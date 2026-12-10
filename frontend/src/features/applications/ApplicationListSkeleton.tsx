import { SkeletonCard } from "@/components/SkeletonCard";

import styles from "./applications.module.css";

const PLACEHOLDERS = [1, 2, 3];

/** Wireframe 2.4: screen readers hear "Loading Job Applications"; the grey cards are hidden. */
export function ApplicationListSkeleton() {
  return (
    <div role="status" aria-label="Loading Job Applications" className={styles.grid}>
      {PLACEHOLDERS.map((key) => (
        <SkeletonCard key={key} />
      ))}
    </div>
  );
}
