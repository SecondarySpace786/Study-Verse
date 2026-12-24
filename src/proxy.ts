/** Textbooks are read only through /book-data, which checks the session. */
export function proxy() {
  return new Response("Not found", { status: 404 });
}

export const config = { matcher: "/textbooks/:path*" };
