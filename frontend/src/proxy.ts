import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE } from "@/features/auth/session";

/**
 * Next.js calls this before rendering a page that matches `config`. A visitor without a
 * session goes straight to sign in, instead of seeing "Loading…" first.
 *
 * It's a shortcut, not the protection: it only looks at whether the cookie exists. Every
 * call to the API still checks the session (features/auth/authed-api.ts), and the API
 * verifies the token. For the same reason /sign-in doesn't send anyone with a cookie back
 * to the list: with a token the API rejects, the two would redirect to each other forever.
 */
export function proxy(request: NextRequest): NextResponse {
  // A Server Action is a POST to its page's URL. It redirects by itself, in the way React
  // expects from an action.
  const isAction = request.method === "POST";
  if (isAction || request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.next();
  }
  return NextResponse.redirect(new URL("/sign-in", request.url));
}

// Next.js reads this at build time without running it, so it has to be a literal.
export const config = { matcher: ["/applications/:path*"] };
