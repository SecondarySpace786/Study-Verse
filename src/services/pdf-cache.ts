import type { PDFDocumentProxy } from "pdfjs-dist";
import { db } from "@/lib/db";
import { closePdf, getBookBlob, openPdf, pageText } from "@/services/pdf";
import type { Book, PageText } from "@/types";

interface Entry {
  promise: Promise<PDFDocumentProxy>;
  users: number;
  timer?: ReturnType<typeof setTimeout>;
}

const KEEP_MS = 30_000;
const entries = new Map<string, Entry>();
const keyOf = (book: Book) => `${book.id}:${book.fingerprint ?? ""}`;

/** Shares one open document between components and closes it soon after the last one leaves. */
export function acquirePdf(book: Book, onProgress?: (fraction: number) => void): { promise: Promise<PDFDocumentProxy>; release: () => void } {
  const key = keyOf(book);
  let entry = entries.get(key);
  if (!entry) {
    entry = { promise: getBookBlob(book, onProgress).then(openPdf), users: 0 };
    entries.set(key, entry);
    entry.promise.catch(() => entries.delete(key));
  }
  const current = entry;
  current.users++;
  clearTimeout(current.timer);
  let released = false;
  return {
    promise: current.promise,
    release: () => {
      if (released) return;
      released = true;
      if (--current.users) return;
      current.timer = setTimeout(() => {
        if (entries.get(key) === current) entries.delete(key);
        void current.promise.then(closePdf, () => undefined);
      }, KEEP_MS);
    },
  };
}

const WATERMARK = /^(not for sale|pectaa|web version of pectaa textbook|not|for|sale)$/i;

export function cleanText(text: string): string {
  return text.split("\n").map((line) => line.trim()).filter((line) => line && !WATERMARK.test(line)).join("\n");
}

/** Reads text that is embedded in the PDF. Scanned pages come back empty and need OCR. */
export async function getPageText(book: Book, doc: PDFDocumentProxy, page: number): Promise<PageText> {
  const id = `${book.id}:${page}`;
  const stored = await db.pageText.get(id);
  if (stored) return stored;
  const row: PageText = { id, bookId: book.id, page, text: cleanText(await pageText(await doc.getPage(page))), source: "pdf" };
  await db.pageText.put(row);
  return row;
}

export async function saveOcrText(bookId: string, page: number, text: string): Promise<void> {
  await db.pageText.put({ id: `${bookId}:${page}`, bookId, page, text, source: "ocr" });
}
