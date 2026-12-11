import { SkeletonCard } from "@/components/SkeletonCard";
import { Stack } from "@/components/Stack";
import { TwoColumns } from "@/components/TwoColumns";

/** The detail while it loads: announced once, the grey panels hidden from screen readers. */
export function ApplicationDetailSkeleton() {
  return (
    <div role="status" aria-label="Loading Job Application">
      <TwoColumns
        first={<SkeletonCard />}
        second={
          <Stack>
            <SkeletonCard />
            <SkeletonCard />
          </Stack>
        }
      />
    </div>
  );
}
