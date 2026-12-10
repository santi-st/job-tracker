import { unstable_rethrow } from "next/navigation";

import { Button } from "@/components/Button";

import { signOut } from "./actions";
import { type CurrentUser, getCurrentUser } from "./current-user";
import styles from "./UserMenu.module.css";

/**
 * Who is signed in, and the way out. An async Server Component: it waits for the API on
 * the server and sends finished HTML. It reads the session cookie, so whoever renders it
 * must wrap it in <Suspense>.
 */
export async function UserMenu() {
  return (
    <div className={styles.menu}>
      {await greeting()}
      {/* A Server Action as the form's action: signing out works even before JavaScript loads. */}
      <form action={signOut}>
        <Button type="submit" variant="ghost">
          Sign out
        </Button>
      </form>
    </div>
  );
}

/**
 * The menu lives in a layout, and an error in a layout skips its segment's error.tsx and
 * replaces the whole page. If the API fails, losing the greeting is enough: the page
 * reports its own error, and sign out still works.
 */
async function greeting() {
  let user: CurrentUser;
  try {
    user = await getCurrentUser();
  } catch (error) {
    // redirect() works by throwing: let Next.js's own errors through.
    unstable_rethrow(error);
    console.error("Couldn't load the signed-in User", error);
    return null;
  }
  return <span>Signed in as {user.fullName ?? user.email}</span>;
}
