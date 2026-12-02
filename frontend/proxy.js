import { NextResponse } from "next/server";

const normalizePath = (pathname) => {
  if (!pathname || pathname === "/") return "/";
  return pathname.replace(/\/+$/, "") || "/";
};

const SENSITIVE_QUERY_KEYS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "confirmpassword",
  "pass",
  "pwd",
  "email",
  "token",
]);

const isAuthRoute = (path) =>
  path === "/login" ||
  path === "/signup" ||
  path === "/platform/login" ||
  path === "/portal/login" ||
  path === "/forgot-password" ||
  path.startsWith("/forgot-password/") ||
  path === "/reset-password" ||
  path.startsWith("/reset-password/") ||
  path === "/change-password" ||
  path === "/verify-email" ||
  path.startsWith("/verify-email/");

export function proxy(request) {
  const path = normalizePath(request.nextUrl.pathname);

  // Defense-in-depth: never allow credentials in URL query parameters on auth routes
  if (isAuthRoute(path) && request.nextUrl.searchParams.size > 0) {
    const cleanUrl = request.nextUrl.clone();
    let scrubbed = false;
    for (const key of Array.from(cleanUrl.searchParams.keys())) {
      if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        cleanUrl.searchParams.delete(key);
        scrubbed = true;
      }
    }
    if (scrubbed) {
      const response = NextResponse.redirect(cleanUrl, 303);
      response.headers.set("Cache-Control", "no-store");
      response.headers.set("Referrer-Policy", "no-referrer");
      return response;
    }
  }

  // Platform administration routes are strictly isolated from clinic sessions
  if (path === "/platform/login") {
    return NextResponse.next();
  }
  if (path === "/platform" || path.startsWith("/platform/")) {
    const hasPlatformSession = request.cookies.has("platformAccessToken");
    if (!hasPlatformSession) {
      return NextResponse.redirect(new URL("/platform/login", request.url));
    }
    return NextResponse.next();
  }

  const publicPath =
    path === "/" ||
    path === "/login" ||
    path === "/signup" ||
    path === "/terms" ||
    path === "/privacy" ||
    path === "/forgot-password" ||
    path.startsWith("/forgot-password/") ||
    path === "/reset-password" ||
    path.startsWith("/reset-password/") ||
    path === "/verify-email" ||
    path.startsWith("/verify-email/") ||
    path === "/portal" ||
    path.startsWith("/portal/");

  const hasStaffSession = request.cookies.has("accessToken") || request.cookies.has("refreshToken");
  if (!publicPath && !hasStaffSession) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
