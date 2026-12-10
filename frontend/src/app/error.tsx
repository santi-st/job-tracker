// error.tsx is an error boundary for this route segment: if rendering below it throws
// (for example, the API answers 500), Next.js shows this instead of a blank page. Error
// boundaries catch errors while rendering, so they must be Client Components.
"use client";

import { Button } from "@/components/Button";

import styles from "./page.module.css";

// Next.js already logs the error on the server; the User gets a way to try again.
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className={styles.main}>
      <h1 className={styles.title}>Something went wrong</h1>
      <p className={styles.muted}>The page couldn&apos;t load. Try again in a moment.</p>
      <Button type="button" onClick={retry}>
        Try again
      </Button>
    </main>
  );
}
