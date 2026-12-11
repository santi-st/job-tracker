import type { Metadata } from "next";

import { signIn } from "@/features/auth/actions";
import { SignInForm } from "@/features/auth/SignInForm";

export const metadata: Metadata = { title: "Sign in · Job Tracker" };

// A Server Component handing a Server Action to a Client Component: allowed, because
// what crosses to the browser is a reference to the action, not its code.
export default function SignInPage() {
  return (
    <>
      <h1>Sign in</h1>
      <SignInForm action={signIn} />
    </>
  );
}
