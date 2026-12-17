import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * Next.js 16 Proxy (formerly "middleware").
 *
 * Optimistic protection for private pages: if there is no BetterAuth
 * session cookie, redirect to /login. This is ONLY a convenience -
 * the real security lives on the Express backend, where every request
 * is verified with a signed JWT (see caterly-server auth.middleware.js).
 * Never trust this check alone for sensitive data.
 */

// Add your private page prefixes here as you build them
const PRIVATE_PATHS = ["/dashboard", "/admin", "/bookings", "/profile"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPrivate = PRIVATE_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );

  if (!isPrivate) {
    return NextResponse.next();
  }

  const sessionToken = request.cookies.get("better-auth.session_token")?.value;

  if (!sessionToken) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("from", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/bookings/:path*", "/profile/:path*"],
};
