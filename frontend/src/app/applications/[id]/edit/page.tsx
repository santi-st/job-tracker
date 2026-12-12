import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/BackLink";
import { SkeletonCard } from "@/components/SkeletonCard";
import { Text } from "@/components/Text";
import { EditApplication } from "@/features/applications/EditApplication";
import { parseApplicationId } from "@/features/applications/url-params";

export const metadata: Metadata = { title: "Edit Job Application · Job Tracker" };

type Params = PageProps<"/applications/[id]/edit">["params"];

export default function EditApplicationPage({ params }: PageProps<"/applications/[id]/edit">) {
  return (
    <Suspense fallback={<Loading />}>
      <Edit params={params} />
    </Suspense>
  );
}

function Loading() {
  return (
    <div role="status" aria-label="Loading Job Application">
      <SkeletonCard />
    </div>
  );
}

// The title waits too, so a missing Job Application never shows "Edit" first.
async function Edit({ params }: { params: Params }) {
  const id = parseApplicationId((await params).id);
  if (id === undefined) {
    notFound();
  }
  return (
    <>
      <BackLink href={`/applications/${id}`}>Job Application</BackLink>
      <Text variant="title">Edit Job Application</Text>
      <EditApplication id={id} />
    </>
  );
}
