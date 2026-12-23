"use client";

import { useEffect, useRef, useState } from "react";
import { nameOf, tr } from "@/lib/i18n";
import { usePdf } from "@/hooks/use-pdf";
import { cn } from "@/lib/utils";
import { renderToCanvas } from "@/services/pdf";
import type { Book } from "@/types";

/** A still image of one original textbook page. */
export function PageImage({ book, page, width = 900, className }: { book: Book; page: number; width?: number; className?: string }) {
  const { doc, error } = usePdf(book);
  const holder = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState<string>();
  const key = `${page}:${width}`;
  useEffect(() => {
    if (!doc) return;
    let live = true;
    doc
      .getPage(page)
      .then((proxy) => renderToCanvas(proxy, width))
      .then((canvas) => {
        if (!live) return;
        canvas.className = "block w-full";
        holder.current?.replaceChildren(canvas);
        setDrawn(key);
      })
      .catch((reason: unknown) => console.warn(reason));
    return () => {
      live = false;
    };
  }, [doc, page, width, key]);
  if (error) return <p className="p-6 text-center text-sm text-ink-soft">{tr("The PDF for this book is not on this device. Add it from the library.")}</p>;
  return (
    <div className={cn("relative overflow-hidden rounded-xl border bg-white", className)}>
      {drawn !== key && <div className="skeleton aspect-[3/4] w-full !rounded-none" />}
      <div ref={holder} role="img" aria-label={tr("{0}, PDF page {1}", nameOf(book), page)} className={drawn === key ? "" : "hidden"} />
    </div>
  );
}
