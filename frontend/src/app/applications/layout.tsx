import { Suspense } from "react";

import { UserMenu } from "@/features/auth/UserMenu";

import styles from "../shell.module.css";

// Shared by the list and (soon) the detail. Layouts don't re-render on navigation, so no
// auth decision lives here: every data call checks the session itself (features/auth).
// UserMenu reads the session cookie, so it streams in behind <Suspense> (with Cache
// Components, reading cookies outside a Suspense boundary is a build error).
export default function ApplicationsLayout({ children }: LayoutProps<"/applications">) {
  return (
    <main className={styles.main}>
      <header className={styles.topBar}>
        <span className={styles.brand}>Job Tracker</span>
        <Suspense fallback={<span className={styles.muted}>Loading…</span>}>
          <UserMenu />
        </Suspense>
      </header>
      {children}
    </main>
  );
}
