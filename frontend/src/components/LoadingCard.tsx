import { SkeletonCard } from "./SkeletonCard";

/** A placeholder while one thing loads, announced once as "Loading …". */
export function LoadingCard({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      <SkeletonCard />
    </div>
  );
}
