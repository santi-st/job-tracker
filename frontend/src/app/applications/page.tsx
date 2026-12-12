import type { Metadata } from "next";
import { Suspense } from "react";

import { Text } from "@/components/Text";
import { ApplicationList } from "@/features/applications/ApplicationList";
import { ApplicationListSkeleton } from "@/features/applications/ApplicationListSkeleton";
import { NewApplicationLink } from "@/features/applications/NewApplicationLink";
import { parseStatusFilter } from "@/features/applications/url-params";
import { StatusFilter } from "@/features/applications/StatusFilter";

export const metadata: Metadata = { title: "Job Applications · Job Tracker" };

type SearchParams = PageProps<"/applications">["searchParams"];

// The title is static and shows up at once. The query string (?status=) is only known per
// request, so everything that reads it waits behind <Suspense>, with the wireframe's
// loading state (2.4) as the fallback.
export default function ApplicationsPage({ searchParams }: PageProps<"/applications">) {
  return (
    <>
      <Text variant="title">Job Applications</Text>
      <NewApplicationLink />
      <Suspense fallback={<LoadingList />}>
        <FilteredList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

function LoadingList() {
  return (
    <>
      <StatusFilter />
      <ApplicationListSkeleton />
    </>
  );
}

async function FilteredList({ searchParams }: { searchParams: SearchParams }) {
  const status = parseStatusFilter((await searchParams).status);
  return (
    <>
      {/* The select is uncontrolled (defaultValue): on a client-side navigation React keeps
          the same DOM, so "Clear filter" would leave it showing the old status. A key per
          status makes it a new select, built from the new defaultValue. Sibling keys
          must differ, hence the prefixes. */}
      <StatusFilter key={`filter-${status ?? "all"}`} current={status} />
      {/* The key makes a new filter a new boundary, so it shows the skeleton again
          instead of keeping the old cards on screen while the new ones load. */}
      <Suspense key={`list-${status ?? "all"}`} fallback={<ApplicationListSkeleton />}>
        <ApplicationList status={status} />
      </Suspense>
    </>
  );
}
