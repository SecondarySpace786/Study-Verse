"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/fields";
import { canvasToBlob, renderToCanvas } from "@/services/pdf";

const MAX_PAGES = 40;

export function PrintDialog({ doc, current, onClose }: { doc: PDFDocumentProxy; current: number; onClose: () => void }) {
  const [from, setFrom] = useState(current);
  const [to, setTo] = useState(current);
  const [progress, setProgress] = useState<number>();
  const [images, setImages] = useState<string[]>([]);

  const print = async (event: FormEvent) => {
    event.preventDefault();
    if (from < 1 || to > doc.numPages || to < from) return void toast.error(tr("Choose pages between 1 and {0}.", doc.numPages));
    if (to - from >= MAX_PAGES) return void toast.error(tr("Print up to {0} pages at a time.", MAX_PAGES));
    const urls: string[] = [];
    for (let page = from; page <= to; page++) {
      setProgress(page - from + 1);
      urls.push(URL.createObjectURL(await canvasToBlob(await renderToCanvas(await doc.getPage(page), 1500), "image/jpeg", 0.88)));
    }
    setImages(urls);
    await Promise.all(urls.map((src) => Object.assign(new Image(), { src }).decode()));
    document.body.classList.add("printing");
    window.addEventListener("afterprint", () => {
      document.body.classList.remove("printing");
      urls.forEach((url) => URL.revokeObjectURL(url));
      onClose();
    }, { once: true });
    requestAnimationFrame(() => window.print());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={tr("Print pages")} description={tr("Use PDF page numbers.")} footer={<><Button variant="soft" onClick={onClose}>{tr("Cancel")}</Button><Button type="submit" form="print-form" disabled={progress !== undefined}>{progress ? tr("Preparing page {0}", progress) : tr("Print")}</Button></>}>
      <form id="print-form" onSubmit={print} className="grid grid-cols-2 gap-4">
        <Field label={tr("From page")}><Input type="number" min={1} max={doc.numPages} value={from} onChange={(e) => setFrom(Number(e.target.value))} /></Field>
        <Field label={tr("To page")}><Input type="number" min={1} max={doc.numPages} value={to} onChange={(e) => setTo(Number(e.target.value))} /></Field>
      </form>
      {/* eslint-disable-next-line @next/next/no-img-element -- blob images prepared for the printer */}
      {images.length > 0 && createPortal(<div className="print-only">{images.map((src) => <img key={src} src={src} alt="" className="page" />)}</div>, document.body)}
    </Dialog>
  );
}
