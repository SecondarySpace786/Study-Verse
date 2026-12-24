/** The only pages that open without signing in. */
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/reset-password", "/verify-email"];
/** Pages that make no sense once signed in. */
const GUEST_ONLY = ["/login", "/register"];
const HOME = "/dashboard";

export const isAuthPage = (pathname: string) => AUTH_PAGES.includes(pathname);

/** Where the visitor must go instead, or null if they may stay. */
export function redirectFor(pathname: string, signedIn: boolean, search = ""): string | null {
  if (signedIn) return GUEST_ONLY.includes(pathname) ? HOME : null;
  if (isAuthPage(pathname)) return null;
  return pathname === "/" ? "/login" : `/login?next=${encodeURIComponent(pathname + search)}`;
}

/** A `next` value is followed only when it stays inside the app. */
export function safeNext(next: string | null): string {
  if (!next || !/^\/(?![/\\])/.test(next) || isAuthPage(next.split("?")[0])) return HOME;
  return next;
}
