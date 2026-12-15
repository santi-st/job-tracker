import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/BackLink";
import { LoadingCard } from "@/components/LoadingCard";
import { Text } from "@/components/Text";
import { EditApplication } from "@/features/applications/EditApplication";
import { parseId } from "@/lib/parse-id";

export const metadata: Metadata = { title: "Edit Job Application · Job Tracker" };

type Params = PageProps<"/applications/[id]/edit">["params"];

export default function EditApplicationPage({ params }: PageProps<"/applications/[id]/edit">) {
  return (
    <Suspense fallback={<LoadingCard label="Loading Job Application" />}>
      <Edit params={params} />
    </Suspense>
  );
}

// The title waits too, so a missing Job Application never shows "Edit" first.
async function Edit({ params }: { params: Params }) {
  const id = parseId((await params).id);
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
