import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/BackLink";
import { LoadingCard } from "@/components/LoadingCard";
import { Text } from "@/components/Text";
import { ScheduleInterview } from "@/features/interviews/ScheduleInterview";
import { parseId } from "@/lib/parse-id";

export const metadata: Metadata = { title: "Schedule interview · Job Tracker" };

type Props = PageProps<"/applications/[id]/interviews/new">;

export default function ScheduleInterviewPage({ params }: Props) {
  return (
    <Suspense fallback={<LoadingCard label="Loading Job Application" />}>
      <Schedule params={params} />
    </Suspense>
  );
}

async function Schedule({ params }: Pick<Props, "params">) {
  const id = parseId((await params).id);
  if (id === undefined) {
    notFound();
  }
  return (
    <>
      <BackLink href={`/applications/${id}`}>Job Application</BackLink>
      <Text variant="title">Schedule interview</Text>
      <ScheduleInterview applicationId={id} />
    </>
  );
}
