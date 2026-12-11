import { CardGrid } from "@/components/CardGrid";
import { SkeletonCard } from "@/components/SkeletonCard";

const PLACEHOLDERS = [1, 2, 3];

/** Wireframe 2.4: screen readers hear "Loading Job Applications"; the grey cards are hidden. */
export function ApplicationListSkeleton() {
  return (
    <CardGrid role="status" aria-label="Loading Job Applications">
      {PLACEHOLDERS.map((key) => (
        <SkeletonCard key={key} />
      ))}
    </CardGrid>
  );
}
