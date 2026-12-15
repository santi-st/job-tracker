import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BackLink } from "@/components/BackLink";
import { LoadingCard } from "@/components/LoadingCard";
import { Text } from "@/components/Text";
import { RescheduleInterview } from "@/features/interviews/RescheduleInterview";
import { parseId } from "@/lib/parse-id";

export const metadata: Metadata = { title: "Reschedule interview · Job Tracker" };

type Props = PageProps<"/applications/[id]/interviews/[interviewId]/edit">;

export default function RescheduleInterviewPage({ params }: Props) {
  return (
    <Suspense fallback={<LoadingCard label="Loading interview" />}>
      <Reschedule params={params} />
    </Suspense>
  );
}

async function Reschedule({ params }: Pick<Props, "params">) {
  const { id, interviewId: rawInterviewId } = await params;
  const applicationId = parseId(id);
  const interviewId = parseId(rawInterviewId);
  if (applicationId === undefined || interviewId === undefined) {
    notFound();
  }
  return (
    <>
      <BackLink href={`/applications/${applicationId}`}>Job Application</BackLink>
      <Text variant="title">Reschedule interview</Text>
      <RescheduleInterview applicationId={applicationId} interviewId={interviewId} />
    </>
  );
}
