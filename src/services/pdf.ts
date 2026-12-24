import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { db } from "@/lib/db";
import { downloadTextbook } from "@/services/supabase";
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

/** Returns the stored PDF, copying a bundled textbook into the browser on first use. */
export async function getBookBlob(book: Book, onProgress?: (fraction: number) => void): Promise<Blob> {
  const stored = await db.files.get(book.id);
  if (stored) return stored.blob;
  if (!book.bundledUrl) throw new MissingPdfError("This book has no PDF yet.");

  const blob = (await fetchBundled(book.bundledUrl, onProgress)) ?? (await downloadTextbook(book.bundledUrl.split("/").pop()!));
  if (!blob) throw new MissingPdfError("The PDF for this book is not on this device yet.");
  if ((await blob.slice(0, 5).text()) !== "%PDF-") throw new MissingPdfError("The downloaded file is not a valid PDF.");
  try {
    await db.files.put({ id: book.id, blob, name: `${book.title}.pdf` });
    await db.books.update(book.id, { hasFile: true, fileSize: blob.size });
  } catch (error) {
    // Storage may be full. Reading still works from memory for this visit.
    console.warn("The PDF could not be saved for offline use.", error);
  }
  return blob;
}

async function fetchBundled(url: string, onProgress?: (fraction: number) => void): Promise<Blob | null> {
  const response = await fetch(url).catch(() => null);
  if (!response?.ok || !response.body || response.headers.get("content-type")?.includes("text/html")) return null;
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
