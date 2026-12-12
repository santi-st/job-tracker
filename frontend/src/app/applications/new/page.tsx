import type { Metadata } from "next";

import { BackLink } from "@/components/BackLink";
import { Text } from "@/components/Text";
import { NewApplication } from "@/features/applications/NewApplication";

export const metadata: Metadata = { title: "New Job Application · Job Tracker" };

export default function NewApplicationPage() {
  return (
    <>
      <BackLink href="/applications">Job Applications</BackLink>
      <Text variant="title">New Job Application</Text>
      <NewApplication />
    </>
  );
}
