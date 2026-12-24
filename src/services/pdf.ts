import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { db } from "@/lib/db";
import { firstValidPdf, type PdfSource } from "@/services/pdf-source";
import { changeLocally } from "@/lib/sync/local";
import { authHeaders, downloadOwnPdf, downloadTextbook } from "@/services/supabase";
import type { Book } from "@/types";

const ASSETS = "/vendor/pdfjs/";

export async function loadPdfjs() {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = `${ASSETS}pdf.worker.min.mjs`;
  return pdfjs;
}

export async function openPdf(blob: Blob): Promise<PDFDocumentProxy> {
  const { getDocument } = await loadPdfjs();
  return getDocument({
    data: new Uint8Array(await blob.arrayBuffer()),
    wasmUrl: `${ASSETS}wasm/`,
    cMapUrl: `${ASSETS}cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${ASSETS}standard_fonts/`,
    iccUrl: `${ASSETS}iccs/`,
  }).promise;
}

export async function closePdf(doc: PDFDocumentProxy): Promise<void> {
  await doc.loadingTask.destroy();
}

export async function renderToCanvas(page: PDFPageProxy, width: number, rotation = 0): Promise<HTMLCanvasElement> {
  const base = page.getViewport({ scale: 1, rotation: page.rotate + rotation });
  const viewport = page.getViewport({ scale: width / base.width, rotation: page.rotate + rotation });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement, type = "image/webp", quality = 0.85): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The image could not be created."))), type, quality));
}

export async function pageText(page: PDFPageProxy): Promise<string> {
  const content = await page.getTextContent();
  return content.items.map((item) => ("str" in item ? item.str + (item.hasEOL ? "\n" : " ") : "")).join("").trim();
}

export class MissingPdfError extends Error {}

/** Returns a usable PDF for the book. */
export async function getBookBlob(book: Book, onProgress?: (fraction: number) => void): Promise<Blob> {
  const { blob, doc } = await openBook(book, onProgress);
  await closePdf(doc);
  return blob;
}

/** Opens the book from the saved copy, cloud storage or the bundled file, saving a textbook for offline use. */
export async function openBook(book: Book, onProgress?: (fraction: number) => void): Promise<{ blob: Blob; doc: PDFDocumentProxy }> {
  const attempts: string[] = [];
  const log = (message: string) => {
    attempts.push(message);
    if (process.env.NODE_ENV !== "production") console.info(`[pdf] ${book.id} ${message}`);
  };
  // A file with a fingerprint was uploaded by the student: it is never discarded or swapped for the textbook.
  const uploaded = !!book.fingerprint;
  const saved: PdfSource = {
    name: "saved copy",
    load: async () => (await db.files.get(book.id))?.blob ?? null,
    discard: uploaded ? undefined : () => forgetSavedCopy(book.id),
  };
  const url = book.bundledUrl;
  const sources = [saved];
  // A PDF added on another device is downloaded the first time it is opened here.
  if (uploaded || !url) sources.push({ name: "your cloud copy", load: () => downloadOwnPdf(book.id) });
  if (url && !uploaded) {
    sources.push(
      { name: "cloud storage", load: () => downloadTextbook(url.split("/").pop()!) },
      { name: "bundled file", load: () => fetchBundled(url, onProgress) },
    );
  }

  const found = await firstValidPdf(sources, checkedDocument, log);
  if (!found) {
    if (uploaded) throw new Error(`The PDF you uploaded could not be opened. If you added it on another device, let that device finish uploading. ${attempts.join("; ")}`);
    // The reasons travel with the error because the dev server's log shows errors but not info messages.
    throw new MissingPdfError(url ? `No valid PDF was found for ${book.id}. ${attempts.join("; ")}` : "This book has no PDF yet.");
  }
  if (found.source !== saved.name) await keepOffline(book, found.blob);
  return found;
}

/** Reading the last page catches downloads that were cut short. */
async function checkedDocument(blob: Blob): Promise<PDFDocumentProxy> {
  const doc = await openPdf(blob);
  try {
    await doc.getPage(doc.numPages);
    return doc;
  } catch (error) {
    await closePdf(doc);
    throw error;
  }
}

async function keepOffline(book: Book, blob: Blob): Promise<void> {
  try {
    // A downloaded copy is already in the cloud, so it must not be queued for upload.
    await changeLocally(db, [db.files], () => db.files.put({ id: book.id, blob, name: `${book.title}.pdf` }));
    await db.books.update(book.id, { hasFile: true, fileSize: blob.size });
  } catch (error) {
    // Storage may be full. Reading still works from memory for this visit.
    console.warn("The PDF could not be saved for offline use.", error);
  }
}

/** Removes only the file. Notes, bookmarks and reading progress stay, and nothing is deleted in the cloud. */
function forgetSavedCopy(bookId: string): Promise<void> {
  return changeLocally(db, [db.files, db.books], async () => {
    await db.files.delete(bookId);
    await db.books.update(bookId, { hasFile: false });
  });
}

async function fetchBundled(url: string, onProgress?: (fraction: number) => void): Promise<Blob> {
  const response = await fetch(url.replace(/^\/textbooks\/(.+)\.pdf$/, "/book-data/$1"), { headers: await authHeaders() });
  const type = response.headers.get("content-type") ?? "";
  if (response.status === 204) throw new Error("HTTP 204 with no content. A browser extension or download manager may have taken the request.");
  if (!response.ok || !response.body) throw new Error(`HTTP ${response.status} ${type}`);
  const total = Number(response.headers.get("content-length")) || 0;
  const reader = response.body.getReader();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    if (total) onProgress?.(received / total);
  }
  return new Blob(parts, { type: "application/pdf" });
}
