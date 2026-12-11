import { LinkButton } from "@/components/Button";
import { StatusMessage } from "@/components/StatusMessage";
import { Text } from "@/components/Text";

// notFound() renders this: the id isn't a number, doesn't exist, or belongs to another
// User. The three look the same on purpose, as they do in the API.
export default function ApplicationNotFound() {
  return (
    <>
      <Text variant="title">Job Application not found</Text>
      <StatusMessage
        title="There's nothing here"
        text="This Job Application doesn't exist, or it isn't yours."
        action={<LinkButton href="/applications">See your Job Applications</LinkButton>}
      />
    </>
  );
}
