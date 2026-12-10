// A Client Component because it hands AuthForm a function (`fields`): functions can only
// cross from the server to the browser when they're Server Actions.
"use client";

import { TextField } from "@/components/TextField";

import { AuthForm, type AuthAction } from "./AuthForm";

// Wireframe 1.1 / 1.2. The error never says which field is wrong.
export function SignInForm({ action }: { action: AuthAction }) {
  return (
    <AuthForm
      action={action}
      submitLabel="Sign in"
      pendingLabel="Signing in…"
      alternative={{ href: "/register", label: "Create an account" }}
      fields={(email) => (
        <>
          <TextField
            label="Email"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={email}
          />
          <TextField
            label="Password"
            name="password"
            type="password"
            autoComplete="current-password"
            required
          />
        </>
      )}
    />
  );
}
