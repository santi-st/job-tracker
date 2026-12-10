"use client";

import { TextField } from "@/components/TextField";

import { AuthForm, type AuthAction } from "./AuthForm";

// Wireframe 1.3. The limits mirror the API's UserCreate: the browser checks them first,
// the API still has the last word.
export function RegisterForm({ action }: { action: AuthAction }) {
  return (
    <AuthForm
      action={action}
      submitLabel="Create account"
      pendingLabel="Creating account…"
      alternative={{ href: "/sign-in", label: "I already have an account" }}
      fields={(email) => (
        <>
          <TextField
            label="Full name (optional)"
            name="full_name"
            autoComplete="name"
            maxLength={200}
          />
          <TextField
            label="Email (required)"
            name="email"
            type="email"
            autoComplete="email"
            required
            defaultValue={email}
          />
          <TextField
            label="Password (required)"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            hint="Between 8 and 128 characters"
          />
        </>
      )}
    />
  );
}
