// The detail's error boundary. Without it, /applications/error.tsx would catch the error
// and say the *list* couldn't load. Error boundaries must be Client Components.
"use client";

import { Button } from "@/components/Button";
import { StatusMessage } from "@/components/StatusMessage";
import { Text } from "@/components/Text";

export default function ApplicationError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <Text variant="title">Job Application</Text>
      <StatusMessage
        title="We couldn't load this Job Application"
        text="Check your connection and try again."
        action={
          <Button type="button" onClick={retry}>
            Try again
          </Button>
        }
        isError
      />
    </>
  );
}
