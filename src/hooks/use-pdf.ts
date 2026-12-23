"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useState } from "react";
import { MissingPdfError } from "@/services/pdf";
import { acquirePdf } from "@/services/pdf-cache";
import type { Book } from "@/types";

export interface PdfState {
  doc?: PDFDocumentProxy;
  progress: number;
  error?: "missing" | "broken";
}

export function usePdf(book: Book | null | undefined): PdfState {
  const [state, setState] = useState<PdfState & { key?: string }>({ progress: 0 });
  const key = book && `${book.id}:${book.fingerprint ?? ""}`;
  useEffect(() => {
    if (!book) return;
    let live = true;
    const { promise, release } = acquirePdf(book, (progress) => live && setState({ progress, key: key! }));
    promise.then(
      (doc) => live && setState({ doc, progress: 1, key: key! }),
      (error: unknown) => {
        console.warn(error);
        if (live) setState({ progress: 0, error: error instanceof MissingPdfError ? "missing" : "broken", key: key! });
      },
    );
    return () => {
      live = false;
      release();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- progress writes change the book object, but only a new file needs a new document
  }, [key]);
  return state.key === key ? state : { progress: 0 };
}
