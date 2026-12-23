import type { PDFDocumentProxy } from "pdfjs-dist";
import { db } from "@/lib/db";
import { normalize } from "@/lib/text";
import { uid } from "@/lib/utils";
import { canvasToBlob, closePdf, openPdf, pageText, renderToCanvas } from "@/services/pdf";
import { newChapter } from "@/services/seed";
import type { Book, Chapter } from "@/types";

export interface DraftChapter {
  title: string;
  startPage: number;
}

export interface InspectedPdf {
  fingerprint: string;
  totalPages: number;
  cover: Blob;
  chapters: DraftChapter[];
  /** Where the chapter list came from. */
  detectedBy: "outline" | "headings" | "none";
}

const MAX_BYTES = 500 * 1024 * 1024;

export async function validatePdf(file: File): Promise<string | null> {
  if (file.size === 0) return "This file is empty.";
  if (file.size > MAX_BYTES) return "This file is larger than 500 MB.";
  if (!(await file.slice(0, 1024).text()).includes("%PDF-")) return "This file is not a PDF.";
  return null;
}

async function outlineChapters(doc: PDFDocumentProxy): Promise<DraftChapter[]> {
  const outline = (await doc.getOutline()) ?? [];
  const chapters: DraftChapter[] = [];
  for (const item of outline) {
    try {
      const dest = typeof item.dest === "string" ? await doc.getDestination(item.dest) : item.dest;
      if (dest?.[0] && item.title.trim()) chapters.push({ title: item.title.trim(), startPage: (await doc.getPageIndex(dest[0])) + 1 });
    } catch {
      continue;
    }
  }
  return chapters.sort((a, b) => a.startPage - b.startPage);
}

const HEADING = /^(?:(?:chapter|unit|lesson)\s*[-:]?\s*\d{1,2}|(?:باب|سبق|یونٹ)\s*(?:نمبر)?\s*[-:]?\s*[\d۰-۹]{1,2})\b[\s:.\-–]*(.*)$/i;

async function headingChapters(doc: PDFDocumentProxy): Promise<DraftChapter[]> {
  const chapters: DraftChapter[] = [];
  for (let number = 1; number <= doc.numPages; number++) {
    const lines = (await pageText(await doc.getPage(number))).split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 6);
    const index = lines.findIndex((line) => HEADING.test(line));
    if (index < 0) continue;
    const title = lines[index].match(HEADING)?.[1]?.trim() || lines[index + 1] || lines[index];
    if (title.length < 120 && chapters.at(-1)?.title !== title) chapters.push({ title, startPage: number });
  }
  // A contents page or running header matches on nearly every page, which is not a chapter list.
  return chapters.length > doc.numPages / 3 ? [] : chapters;
}

export async function inspectPdf(file: Blob, onStep?: (step: string) => void): Promise<InspectedPdf> {
  onStep?.("Opening PDF");
  const doc = await openPdf(file);
  try {
    onStep?.("Making the cover");
    const cover = await canvasToBlob(await renderToCanvas(await doc.getPage(1), 480));
    onStep?.("Looking for chapters");
    const outline = await outlineChapters(doc);
    const chapters = outline.length > 1 ? outline : await headingChapters(doc);
    return {
      fingerprint: doc.fingerprints[0] ?? "",
      totalPages: doc.numPages,
      cover,
      chapters,
      detectedBy: outline.length > 1 ? "outline" : chapters.length ? "headings" : "none",
    };
  } finally {
    await closePdf(doc);
  }
}

export async function findDuplicate(title: string, fingerprint: string, size: number, exceptId?: string): Promise<Book | undefined> {
  const books = await db.books.toArray();
  return books.find(
    (b) =>
      b.id !== exceptId &&
      ((!!fingerprint && b.fingerprint === fingerprint && b.fileSize === size) || (b.kind === "textbook" && b.hasFile && normalize(b.title) === normalize(title))),
  );
}

export function withEndPages(drafts: DraftChapter[], book: Pick<Book, "id" | "subjectId" | "totalPages">): Chapter[] {
  return drafts.map((draft, order) =>
    newChapter({
      id: uid(),
      bookId: book.id,
      subjectId: book.subjectId,
      order,
      title: draft.title,
      startPage: draft.startPage,
      endPage: Math.max(draft.startPage, (drafts[order + 1]?.startPage ?? book.totalPages + 1) - 1),
    }),
  );
}

export async function createBook(book: Book, file: File, drafts: DraftChapter[]): Promise<void> {
  await db.transaction("rw", db.books, db.files, db.chapters, async () => {
    await db.files.put({ id: book.id, blob: file, name: file.name });
    await db.books.put(book);
    await db.chapters.bulkPut(withEndPages(drafts, book));
  });
}

/** Swaps the PDF. Notes and questions stay; page-based data is cleared unless the pages still match. */
export async function replacePdf(book: Book, file: File, pdf: InspectedPdf, keepPages: boolean): Promise<void> {
  await db.transaction("rw", [db.books, db.files, db.chapters, db.annotations, db.bookmarks, db.pageText], async () => {
    await db.files.put({ id: book.id, blob: file, name: file.name });
    await db.pageText.where({ bookId: book.id }).delete();
    const changes: Partial<Book> = { hasFile: true, totalPages: pdf.totalPages, fingerprint: pdf.fingerprint, fileSize: file.size, cover: pdf.cover, coverUrl: undefined, sourceNote: undefined };
    if (!keepPages) {
      await db.annotations.where({ bookId: book.id }).delete();
      await db.bookmarks.where({ bookId: book.id }).delete();
      await db.chapters.where({ bookId: book.id }).delete();
      await db.chapters.bulkPut(withEndPages(pdf.chapters, { ...book, totalPages: pdf.totalPages }));
      Object.assign(changes, { readPages: [], lastPage: 1, anchors: [[1, 1]] });
    } else {
      changes.readPages = book.readPages.filter((p) => p <= pdf.totalPages);
      changes.lastPage = Math.min(book.lastPage, pdf.totalPages);
    }
    await db.books.update(book.id, changes);
  });
}

export async function deleteBook(id: string): Promise<void> {
  await db.transaction("rw", [db.books, db.files, db.chapters, db.annotations, db.bookmarks, db.pageText, db.questions, db.notes, db.cards, db.tasks], async () => {
    const chapterIds = await db.chapters.where({ bookId: id }).primaryKeys();
    for (const table of [db.files, db.books]) await table.delete(id);
    for (const table of [db.annotations, db.bookmarks, db.pageText, db.chapters, db.questions]) await table.where({ bookId: id }).delete();
    await db.notes.where({ bookId: id }).modify({ bookId: undefined, chapterId: undefined, page: undefined });
    await db.cards.where("chapterId").anyOf(chapterIds).modify({ chapterId: undefined });
    await db.tasks.where("chapterId").anyOf(chapterIds).modify({ chapterId: undefined });
  });
}

export async function reorder(table: "books" | "chapters", ids: string[]): Promise<void> {
  await db.transaction("rw", db[table], async () => {
    await Promise.all(ids.map((id, order) => (table === "books" ? db.books.update(id, { order }) : db.chapters.update(id, { order }))));
  });
}

export async function markPageRead(bookId: string, page: number): Promise<void> {
  await db.transaction("rw", db.books, db.chapters, async () => {
    const book = await db.books.get(bookId);
    if (!book || book.readPages.includes(page)) return;
    await db.books.update(bookId, { readPages: [...book.readPages, page].sort((a, b) => a - b) });
    await db.chapters
      .where({ bookId })
      .filter((c) => c.status === "not-started" && page >= c.startPage && page <= c.endPage)
      .modify({ status: "in-progress" });
  });
}
