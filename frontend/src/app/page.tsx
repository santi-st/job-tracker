import { Suspense } from "react";

import { UserMenu } from "@/features/auth/UserMenu";

import styles from "./page.module.css";

// Home, for signed-in Users only. The page itself has nothing per-User, so Next.js can
// prerender it; UserMenu reads the session cookie, so it streams in behind <Suspense>
// (with Cache Components, reading cookies outside a Suspense boundary is a build error).
// Without a session, UserMenu redirects to /sign-in.
export default function Home() {
  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <h1 className={styles.title}>Job Tracker</h1>
        <Suspense fallback={<span className={styles.muted}>Loading…</span>}>
          <UserMenu />
        </Suspense>
      </header>
      <p className={styles.muted}>Your Job Applications will be listed here.</p>
    </main>
  );
}
