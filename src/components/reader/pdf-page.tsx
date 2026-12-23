"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { memo, useEffect, useRef, useState, type ReactNode } from "react";
import { tr } from "@/lib/i18n";
import type { Rotation } from "@/components/reader/geometry";
import { normalize } from "@/lib/text";
import { loadPdfjs } from "@/services/pdf";

interface PdfPageProps {
  doc: PDFDocumentProxy;
  page: number;
  width: number;
  height: number;
  rotation: Rotation;
  query: string;
  children: (hasText: boolean) => ReactNode;
}

const MAX_PIXELS = 9_000_000;

function markMatches(divs: HTMLElement[], query: string): void {
  const needle = normalize(query);
  for (const div of divs) div.style.backgroundColor = needle.length > 1 && normalize(div.textContent ?? "").includes(needle) ? "rgb(255 170 0 / 0.45)" : "";
}

/** Mounted only for pages near the viewport. Unmounting frees the canvas memory. */
export const PdfPage = memo(function PdfPage({ doc, page, width, height, rotation, query, children }: PdfPageProps) {
  const canvasBox = useRef<HTMLDivElement>(null);
  const textBox = useRef<HTMLDivElement>(null);
  const divs = useRef<HTMLElement[]>([]);
  const latestQuery = useRef(query);
  const [ready, setReady] = useState(false);
  const [hasText, setHasText] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    latestQuery.current = query;
    markMatches(divs.current, query);
  }, [query]);

  useEffect(() => {
    let live = true;
    let stop = () => {};
    const draw = async () => {
      const [pdfjs, proxy] = await Promise.all([loadPdfjs(), doc.getPage(page)]);
      if (!live) return;
      const angle = (proxy.rotate + rotation) % 360;
      const base = proxy.getViewport({ scale: 1, rotation: angle });
      const scale = width / base.width;
      const density = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MAX_PIXELS / (width * height)));
      const viewport = proxy.getViewport({ scale: scale * density, rotation: angle });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      canvas.className = "block size-full";
      const task = proxy.render({ canvas, viewport });
      stop = () => task.cancel();
      await task.promise;
      if (!live) return;
      canvasBox.current?.replaceChildren(canvas);
      setReady(true);

      const content = await proxy.getTextContent();
      if (!live || !textBox.current) return;
      const container = textBox.current;
      container.replaceChildren();
      container.style.setProperty("--total-scale-factor", String(scale));
      const layer = new pdfjs.TextLayer({ textContentSource: content, container, viewport: proxy.getViewport({ scale, rotation: angle }) });
      stop = () => layer.cancel();
      await layer.render();
      if (!live) return;
      divs.current = layer.textDivs;
      markMatches(layer.textDivs, latestQuery.current);
      setHasText(content.items.some((item) => "str" in item && item.str.trim().length > 12));
    };
    draw().catch((error: unknown) => {
      const cancelled = error instanceof Error && /cancel/i.test(error.name + error.message);
      if (live && !cancelled) {
        console.error(error);
        setFailed(true);
      }
    });
    return () => {
      live = false;
      stop();
    };
  }, [doc, page, width, height, rotation]);

  return (
    <>
      {!ready && !failed && <div className="skeleton absolute inset-0 !rounded-none" />}
      {failed && <p className="absolute inset-0 grid place-items-center bg-white p-6 text-center text-sm text-[#565a7d]">{tr("This page could not be drawn. The PDF may be damaged here.")}</p>}
      <div ref={canvasBox} className="absolute inset-0" />
      <div ref={textBox} className="textLayer" />
      {children(hasText)}
    </>
  );
});
