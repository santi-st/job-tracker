/**
 * What a sign in or register action returns to its form when it doesn't redirect.
 * The email comes back so the User doesn't type it again; the password never does.
 */
export type AuthFormState = {
  error: string | null;
  email: string;
};

export const INITIAL_AUTH_STATE: AuthFormState = { error: null, email: "" };
