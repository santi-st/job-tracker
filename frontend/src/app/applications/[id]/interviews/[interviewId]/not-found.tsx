import { LinkButton } from "@/components/Button";
import { StatusMessage } from "@/components/StatusMessage";
import { Text } from "@/components/Text";

// Closer than the Job Application's own not-found.tsx, so Next.js picks this one here.
export default function InterviewNotFound() {
  return (
    <>
      <Text variant="title">Interview not found</Text>
      <StatusMessage
        title="There's nothing here"
        text="This interview doesn't exist, or it isn't yours."
        action={<LinkButton href="/applications">See your Job Applications</LinkButton>}
      />
    </>
  );
}
