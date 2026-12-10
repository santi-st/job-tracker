/**
 * When the API's JWT expires, read from its `exp` claim, so the cookie can expire with it.
 *
 * This does NOT verify the signature: the frontend doesn't have the secret and doesn't need
 * it. The API verifies the token on every request; here it only sets a cookie lifetime.
 * A token that can't be read gets no expiry (a session cookie) rather than an error.
 */
export function tokenExpiry(token: string): Date | undefined {
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString());
    return typeof payload.exp === "number" ? new Date(payload.exp * 1000) : undefined;
  } catch {
    return undefined;
  }
}
