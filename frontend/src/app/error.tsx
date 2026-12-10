// The last-resort error boundary, for pages without one of their own. Error boundaries
// catch errors while rendering, so they must be Client Components.
"use client";

import { Button } from "@/components/Button";
import { PageContainer } from "@/components/PageContainer";
import { StatusMessage } from "@/components/StatusMessage";

// Next.js already logs the error on the server; the User gets a way to try again.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <PageContainer>
      <StatusMessage
        title="Something went wrong"
        text="The page couldn't load. Try again in a moment."
        action={
          <Button type="button" onClick={retry}>
            Try again
          </Button>
        }
        isError
      />
    </PageContainer>
  );
}
