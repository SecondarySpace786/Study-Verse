import type { Book } from "@/types";

type Anchored = Pick<Book, "anchors" | "totalPages">;

/** Printed page for a PDF page, or null for covers and front matter. */
export function toPrinted(book: Anchored, pdfPage: number): number | null {
  const anchor = book.anchors.findLast(([pdf]) => pdf <= pdfPage);
  return anchor ? anchor[1] + pdfPage - anchor[0] : null;
}

/** PDF page for a printed page, or null when this copy does not contain it. */
export function toPdf(book: Anchored, printed: number): number | null {
  const index = book.anchors.findLastIndex(([, start]) => start <= printed);
  if (index < 0) return null;
  const [pdf, start] = book.anchors[index];
  const page = pdf + printed - start;
  const limit = book.anchors[index + 1]?.[0] ?? book.totalPages + 1;
  return page < limit ? page : null;
}
