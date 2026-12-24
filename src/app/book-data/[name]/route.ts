import { readFile } from "node:fs/promises";
import path from "node:path";
import { TEXTBOOKS } from "@/data/textbooks";
import { isStudent } from "@/services/server-auth";

/**
 * Serves a local textbook from an address and type that do not look like a PDF download.
 * Download managers take over `.pdf` requests and leave the reader with an empty reply.
 */
export async function GET(request: Request, context: RouteContext<"/book-data/[name]">) {
  if (!(await isStudent(request))) return new Response("Sign in to read textbooks.", { status: 401 });
  const { name } = await context.params;
  // Only listed books, so the name can never reach another file.
  if (!TEXTBOOKS.some((book) => book.file === name)) return new Response("Not found", { status: 404 });
  const bytes = await readFile(path.join(process.cwd(), "public", "textbooks", `${name}.pdf`)).catch(() => null);
  if (!bytes) return new Response("Not found", { status: 404 });
  return new Response(bytes, { headers: { "Content-Type": "application/octet-stream", "Content-Length": String(bytes.length), "Cache-Control": "private, no-store" } });
}
