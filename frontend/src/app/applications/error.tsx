// The list's error boundary (wireframe 2.5): if anything below /applications throws while
// rendering (the API is down, it answered 500…), this replaces the page content. The
// layout above it (top bar, sign out) stays. Error boundaries must be Client Components.
"use client";

import { Button } from "@/components/Button";
import { StatusMessage } from "@/components/StatusMessage";

import styles from "../shell.module.css";

export default function ApplicationsError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <>
      <h1 className={styles.title}>Job Applications</h1>
      <StatusMessage
        title="We couldn't load the list"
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
