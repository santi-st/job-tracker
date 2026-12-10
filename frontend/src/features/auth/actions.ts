// Server Actions: functions that run on the Next.js server but can be passed to a <form>
// in the browser. React sends the form data to the server with a POST; no API route
// needed. Every export of a "use server" file must be an async function.
"use server";

import { redirect } from "next/navigation";

import { logIn, registerUser } from "./api";
import type { AuthFormState } from "./form-state";
import { endSession, startSession } from "./session";

function field(form: FormData, name: string): string {
  return String(form.get(name) ?? "");
}

// The signature `(previousState, formData)` is what useActionState expects: what this
// returns becomes the form's new state. redirect() throws, so it never returns.
export async function signIn(_: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = field(form, "email").trim();
  const result = await logIn(email, field(form, "password"));
  if (result.error !== undefined) {
    return { error: result.error, email };
  }
  await startSession(result.token);
  // Straight to the list, not "/": the config redirect from "/" doesn't change the URL on
  // a client-side navigation, so the list would show under "/".
  redirect("/applications");
}

export async function register(previous: AuthFormState, form: FormData): Promise<AuthFormState> {
  const email = field(form, "email").trim();
  const created = await registerUser({
    email,
    password: field(form, "password"),
    fullName: field(form, "full_name").trim(),
  });
  if (created.error !== undefined) {
    return { error: created.error, email };
  }
  // The API doesn't return a token on register: sign in with the same form.
  return signIn(previous, form);
}

export async function signOut(): Promise<void> {
  await endSession();
  redirect("/sign-in");
}
