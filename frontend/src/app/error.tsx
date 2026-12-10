// The last-resort error boundary, for pages without one of their own. Error boundaries
// catch errors while rendering, so they must be Client Components.
"use client";

import { Button } from "@/components/Button";
import { StatusMessage } from "@/components/StatusMessage";

import styles from "./shell.module.css";

// Next.js already logs the error on the server; the User gets a way to try again.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className={styles.main}>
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
    </main>
  );
}
