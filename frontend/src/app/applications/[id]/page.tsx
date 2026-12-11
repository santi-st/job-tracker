import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/BackLink";
import { ApplicationDetail } from "@/features/applications/ApplicationDetail";
import { ApplicationDetailSkeleton } from "@/features/applications/ApplicationDetailSkeleton";
import { parseApplicationId } from "@/features/applications/url-params";

export const metadata: Metadata = { title: "Job Application · Job Tracker" };

type Params = PageProps<"/applications/[id]">["params"];

// The way back shows up at once. The id is only known per request, so everything that
// reads it waits behind <Suspense>, with the skeleton as the fallback.
export default function ApplicationPage({ params }: PageProps<"/applications/[id]">) {
  return (
    <>
      <BackLink href="/applications">Job Applications</BackLink>
      <Suspense fallback={<ApplicationDetailSkeleton />}>
        <Detail params={params} />
      </Suspense>
    </>
  );
}

async function Detail({ params }: { params: Params }) {
  const id = parseApplicationId((await params).id);
  if (id === undefined) {
    notFound();
  }
  return <ApplicationDetail id={id} />;
}
