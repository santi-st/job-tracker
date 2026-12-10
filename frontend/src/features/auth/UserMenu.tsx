import { Button } from "@/components/Button";

import { signOut } from "./actions";
import { getCurrentUser } from "./current-user";
import styles from "./UserMenu.module.css";

/**
 * Who is signed in, and the way out. An async Server Component: it waits for the API on
 * the server and sends finished HTML. It reads the session cookie, so whoever renders it
 * must wrap it in <Suspense>.
 */
export async function UserMenu() {
  const user = await getCurrentUser();
  return (
    <div className={styles.menu}>
      <span>Signed in as {user.fullName ?? user.email}</span>
      {/* A Server Action as the form's action: signing out works even before JavaScript loads. */}
      <form action={signOut}>
        <Button type="submit" variant="ghost">
          Sign out
        </Button>
      </form>
    </div>
  );
}
