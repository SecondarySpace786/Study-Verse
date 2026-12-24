"use client";

import { useLiveQuery } from "dexie-react-hooks";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Copy, FileUp, FileWarning, Flag, Highlighter, Layers, Library, Minimize2, NotebookPen, Trash2, Underline, WifiOff } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type TouchEvent } from "react";
import { toast } from "sonner";
import { nameOf, tr } from "@/lib/i18n";
import { BookEditor } from "@/components/books/book-editor";
import { openBookEditor } from "@/components/books/use-book-actions";
import { openQuestionImport, QuestionImport } from "@/components/exercises/question-import";
import { AnnotationLayer } from "@/components/reader/annotation-layer";
import { HIGHLIGHTS, mergeLines, PENS, fromView, mapRect, type Rotation, type Tool } from "@/components/reader/geometry";
import { PdfPage } from "@/components/reader/pdf-page";
import { PrintDialog } from "@/components/reader/print-dialog";
import { SidePanel, type PanelTab } from "@/components/reader/side-panel";
import { MarkupBar, TopToolbar } from "@/components/reader/toolbar";
import { EmptyState, subjectStyle } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { useAnnotations } from "@/hooks/use-annotations";
import { useBook, useChapters, useSubjectMap } from "@/hooks/use-data";
import { usePdf } from "@/hooks/use-pdf";
import { db } from "@/lib/db";
import { clamp, cn, saveBlob, uid } from "@/lib/utils";
import { useOnline } from "@/hooks/use-online";
import { markPageRead } from "@/services/books";
import { newCard } from "@/services/cards";
import { getBookBlob } from "@/services/pdf";
import { isIdle, setStudyContext } from "@/services/study-time";
import { useSettings } from "@/stores/settings";
import { useUi } from "@/stores/ui";
import type { Annotation, Book, Chapter } from "@/types";

export function ReaderView() {
  const params = useSearchParams();
  const book = useBook(params.get("book") ?? undefined);
  const subjects = useSubjectMap();
  const chapters = useChapters(book?.id);
  const { doc, error, progress } = usePdf(book);
  const online = useOnline();
  const page = Number(params.get("page")) || undefined;

  if (book === undefined) return <Splash />;
  if (book === null) return <Center><EmptyState icon={Library} title={tr("This book is not in your library")} body={tr("It may have been deleted.")}><Button asChild><Link href="/library">{tr("Open library")}</Link></Button></EmptyState></Center>;
  const style = subjectStyle(book.color ?? subjects.get(book.subjectId)?.color);
  if (error === "missing" && !online && book.bundledUrl) {
    return (
      <Center style={style}>
        <EmptyState icon={WifiOff} title={tr("This book is not saved for offline use yet")} body={tr("Open it once with an internet connection and it stays on this device.")}>
          <Button variant="sub" onClick={() => location.reload()}>{tr("Try again")}</Button>
          <Button variant="ghost" asChild><Link href="/library">{tr("Back to library")}</Link></Button>
        </EmptyState>
      </Center>
    );
  }
  if (error) {
    return (
      <Center style={style}>
        <EmptyState icon={error === "missing" ? FileUp : FileWarning} title={error === "missing" ? tr("This book needs its PDF") : tr("This PDF could not be opened")} body={error === "missing" ? tr("Upload your copy once and it stays on this device for offline reading.") : tr("The file may be damaged. Replace it with another copy.")}>
          {error === "missing" && book.bundledUrl && <Button variant="sub" onClick={() => location.reload()}>{tr("Try again")}</Button>}
          <Button variant={error === "missing" && book.bundledUrl ? "outline" : "sub"} onClick={() => openBookEditor({ type: "replace", book })}><FileUp /> {error === "missing" ? tr("Upload PDF") : tr("Replace PDF")}</Button>
          {book.sourceUrl && <Button variant="outline" asChild><a href={book.sourceUrl} target="_blank" rel="noopener noreferrer">{tr("Get it from {0}", book.sourceName)}</a></Button>}
          <Button variant="ghost" asChild><Link href="/library">{tr("Back to library")}</Link></Button>
        </EmptyState>
        <BookEditor />
      </Center>
    );
  }
  if (!doc || !chapters) return <Splash style={style} title={nameOf(book)} progress={progress} />;
  return <Reader key={book.id + (book.fingerprint ?? "")} book={book} doc={doc} chapters={chapters} target={page} style={style} />;
}

function Center({ children, style }: { children: React.ReactNode; style?: React.CSSProperties }) {
  return <main style={style} className="mx-auto grid min-h-dvh max-w-2xl place-items-center p-4"><div className="w-full">{children}</div></main>;
}

function Splash({ title, progress = 0, style }: { title?: string; progress?: number; style?: React.CSSProperties }) {
  return (
    <div style={style} role="status" className="grid min-h-dvh place-items-center p-6">
      <div className="w-64 text-center">
        <div className="skeleton mx-auto aspect-[3/4] w-32" />
        <p className="mt-5 font-semibold">{tr("Opening {0}", title ?? tr("book"))}</p>
        {progress > 0 && progress < 1 && <><ProgressBar className="mt-3" value={Math.round(progress * 100)} label={tr("Saving book to this device")} /><p className="mt-2 text-sm text-ink-soft">{tr("Saving it for offline reading")}</p></>}
      </div>
    </div>
  );
}

const GAP = 16;
const NEAR = 2;
const READ_AFTER_MS = 8000;

function usePageSizes(doc: PDFDocumentProxy) {
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>();
  useEffect(() => {
    let live = true;
    void Promise.all(Array.from({ length: doc.numPages }, (_, i) => doc.getPage(i + 1).then((p) => p.getViewport({ scale: 1 })))).then((views) => live && setSizes(views.map((v) => ({ w: v.width, h: v.height }))));
    return () => {
      live = false;
    };
  }, [doc]);
  return sizes;
}

function useBoxSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ w: entry.contentRect.width, h: entry.contentRect.height }));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

function Reader({ book, doc, chapters, target, style }: { book: Book; doc: PDFDocumentProxy; chapters: Chapter[]; target?: number; style: React.CSSProperties }) {
  const total = doc.numPages;
  const settings = useSettings();
  const setQuickNote = useUi((s) => s.setQuickNote);
  const marks = useAnnotations(book.id);
  const root = useRef<HTMLDivElement>(null);
  const pages = useRef<HTMLDivElement>(null);
  const [viewport, box] = useBoxSize();
  const sizes = usePageSizes(doc);
  const [current, setCurrent] = useState(() => clamp(target ?? book.lastPage, 1, total));
  const [zoom, setZoom] = useState(settings.zoom);
  const [layout, setLayoutState] = useState(settings.readerLayout);
  const [rotation, setRotation] = useState<Rotation>(0);
  const [tool, setToolState] = useState<Tool>("select");
  const [color, setColor] = useState(HIGHLIGHTS[0].value);
  const [panel, setPanel] = useState(false);
  const [tab, setTab] = useState<PanelTab>("chapters");
  const [query, setQuery] = useState("");
  const [zen, setZen] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [sticky, setSticky] = useState<Annotation | null>(null);
  const [selection, setSelection] = useState<{ text: string; x: number; y: number } | null>(null);
  const jumping = useRef(true);

  const chapter = chapters.find((c) => current >= c.startPage && current <= c.endPage);
  const step = layout === "double" ? 2 : 1;
  const spreadStart = layout === "double" ? current - ((current + 1) % 2) : current;

  const scale = useMemo(() => {
    if (!sizes || !box.w) return 0;
    const turned = rotation % 180 !== 0;
    const { w, h } = sizes[current - 1] ?? sizes[0];
    const pageW = turned ? h : w;
    const pageH = turned ? w : h;
    const across = layout === "double" ? 2 : 1;
    const fitWidth = Math.min((box.w - GAP * (across + 1)) / (pageW * across), layout === "double" ? 3 : 1100 / pageW);
    if (zoom === "width") return fitWidth;
    if (zoom === "page") return Math.min(fitWidth, (box.h - GAP * 2) / pageH);
    return zoom;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- in scroll mode the scale must not change with every page
  }, [sizes, box.w, box.h, zoom, layout, rotation, layout === "scroll" ? 0 : current]);

  const pageBox = useCallback((page: number) => {
    const { w, h } = sizes![page - 1];
    const turned = rotation % 180 !== 0;
    return { width: Math.round((turned ? h : w) * scale), height: Math.round((turned ? w : h) * scale) };
  }, [sizes, rotation, scale]);

  const scrollToPage = useCallback((page: number) => {
    const element = pages.current?.querySelector<HTMLElement>(`[data-page="${page}"]`);
    if (!element || !viewport.current) return;
    jumping.current = true;
    viewport.current.scrollTo({ top: element.offsetTop - GAP / 2, behavior: "instant" });
    requestAnimationFrame(() => requestAnimationFrame(() => (jumping.current = false)));
  }, [viewport]);

  const goTo = useCallback((page: number) => {
    const next = clamp(page, 1, total);
    setCurrent(next);
    setSelection(null);
    if (layout === "scroll") scrollToPage(next);
    else viewport.current?.scrollTo({ top: 0 });
    if (window.innerWidth < 768) setPanel(false);
  }, [layout, scrollToPage, total, viewport]);

  // Keep the same page in view when the zoom, layout or window changes.
  const latest = useRef(current);
  useEffect(() => {
    latest.current = current;
  }, [current]);
  useLayoutEffect(() => {
    if (scale && layout === "scroll") scrollToPage(latest.current);
  }, [scale, layout, rotation, scrollToPage]);

  const [seenTarget, setSeenTarget] = useState(target);
  if (target !== seenTarget) {
    setSeenTarget(target);
    if (target) setCurrent(clamp(target, 1, total));
  }
  useEffect(() => {
    if (target && layout === "scroll") scrollToPage(clamp(target, 1, total));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new link should move the page
  }, [target]);

  const onScroll = () => {
    if (layout !== "scroll" || jumping.current || !viewport.current || !pages.current) return;
    setSelection(null);
    const middle = viewport.current.scrollTop + viewport.current.clientHeight * 0.4;
    let found = 1;
    for (const element of pages.current.children) {
      if ((element as HTMLElement).offsetTop > middle) break;
      found = Number((element as HTMLElement).dataset.page);
    }
    if (found !== current) setCurrent(found);
  };

  useEffect(() => {
    const timer = setTimeout(() => void db.books.update(book.id, { lastPage: current, lastOpenedAt: Date.now() }), 400);
    return () => clearTimeout(timer);
  }, [book.id, current]);

  useEffect(() => {
    if (!settings.autoProgress) return;
    const shown = layout === "double" ? [spreadStart, spreadStart + 1] : [current];
    const timer = setTimeout(() => {
      if (!document.hidden && !isIdle()) for (const page of shown) if (page <= total) void markPageRead(book.id, page);
    }, READ_AFTER_MS);
    return () => clearTimeout(timer);
  }, [book.id, current, layout, settings.autoProgress, spreadStart, total]);

  const inExercise = !!chapter?.exerciseStart && current >= chapter.exerciseStart;
  useEffect(() => {
    setStudyContext({ kind: inExercise ? "exercise" : "reading", subjectId: book.subjectId, bookId: book.id, chapterId: chapter?.id });
  }, [book.id, book.subjectId, chapter?.id, inExercise]);
  useEffect(() => () => setStudyContext(null), []);

  const bookmark = useLiveQuery(() => db.bookmarks.where("[bookId+page]").equals([book.id, current]).first(), [book.id, current]);
  const toggleBookmark = async () => {
    const existing = await db.bookmarks.where("[bookId+page]").equals([book.id, current]).first();
    if (existing) await db.bookmarks.delete(existing.id);
    else await db.bookmarks.add({ id: uid(), bookId: book.id, subjectId: book.subjectId, page: current, label: chapter?.title ?? tr("Page {0}", current), createdAt: Date.now() });
    toast.success(existing ? tr("Bookmark removed") : tr("Page {0} bookmarked", current));
  };

  const zoomBy = (factor: number) => setZoom(clamp(scale * factor, 0.25, 5));
  const setLayout = (next: typeof layout) => {
    setLayoutState(next);
    settings.set({ readerLayout: next });
  };
  const setTool = (next: Tool) => {
    setToolState(next);
    setSelection(null);
    const pens = next === "pencil" || next === "underline";
    const palette = pens ? PENS : HIGHLIGHTS;
    if (!palette.some((c) => c.value === color)) setColor(palette[0].value);
  };
  const addNote = () => setQuickNote({ subjectId: book.subjectId, bookId: book.id, chapterId: chapter?.id, page: current });
  const fullscreen = () => void (document.fullscreenElement ? document.exitFullscreen() : root.current?.requestFullscreen?.());
  const download = async () => saveBlob(await getBookBlob(book), `${nameOf(book)}.pdf`);

  const markSelection = useCallback((kind: "highlight" | "underline" | "important", shade: string) => {
    const picked = window.getSelection();
    if (!picked || picked.isCollapsed) return;
    const range = picked.getRangeAt(0);
    const text = picked.toString().trim();
    for (const element of pages.current?.querySelectorAll<HTMLElement>("[data-page]") ?? []) {
      if (!range.intersectsNode(element)) continue;
      const bounds = element.getBoundingClientRect();
      const inside = [...range.getClientRects()]
        .filter((r) => r.width > 1 && r.height < bounds.height / 4 && r.top >= bounds.top - 1 && r.bottom <= bounds.bottom + 1)
        .map((r) => ({ x: (r.left - bounds.left) / bounds.width, y: (r.top - bounds.top) / bounds.height, w: r.width / bounds.width, h: r.height / bounds.height }));
      const rects = mergeLines(inside).map((r) => mapRect(r, (p) => fromView(p, rotation)));
      if (rects.length) marks.add({ page: Number(element.dataset.page), kind, color: shade, rects, text });
    }
    picked.removeAllRanges();
    setSelection(null);
  }, [marks, rotation]);

  const onPointerUp = () => {
    // The browser finishes updating the selection just after this event.
    setTimeout(() => {
      const picked = window.getSelection();
      const text = picked?.toString().trim() ?? "";
      if (!picked || picked.isCollapsed || text.length < 2 || !pages.current?.contains(picked.anchorNode)) return setSelection(null);
      if (tool === "highlight" || tool === "underline" || tool === "important") return markSelection(tool, color);
      if (tool !== "select") return;
      const rect = picked.getRangeAt(0).getBoundingClientRect();
      const frame = root.current!.getBoundingClientRect();
      setSelection({ text, x: clamp(rect.left + rect.width / 2 - frame.left, 140, frame.width - 140), y: Math.max(64, rect.top - frame.top) });
    });
  };

  const addCard = async (text: string) => {
    await db.cards.add(newCard({ subjectId: book.subjectId, chapterId: chapter?.id, front: text }));
    toast.success(tr("Flashcard saved. Add its answer in Flashcards."));
    setSelection(null);
  };

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const field = event.target as HTMLElement;
      if (field.closest("input, textarea, select, [contenteditable=true], [role=dialog], [role=menu]")) return;
      const command = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();
      const keys: Record<string, () => void> = command
        ? { f: () => { setTab("search"); setPanel(true); }, z: event.shiftKey ? marks.redo : marks.undo, y: marks.redo }
        : {
            arrowright: () => goTo(current + step), pagedown: () => goTo(current + step), arrowleft: () => goTo(current - step), pageup: () => goTo(current - step),
            home: () => goTo(1), end: () => goTo(total), "+": () => zoomBy(1.15), "=": () => zoomBy(1.15), "-": () => zoomBy(1 / 1.15), "0": () => setZoom("width"),
            f: fullscreen, b: () => void toggleBookmark(), n: addNote, r: () => setRotation(((rotation + 90) % 360) as Rotation), d: () => setZen(!zen), h: () => setTool("highlight"), p: () => setTool("pencil"), e: () => setTool("eraser"),
            escape: () => { setTool("select"); setZen(false); },
          };
      const action = event.altKey ? undefined : keys[key];
      if (!action) return;
      event.preventDefault();
      action();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const touch = useRef<{ x: number; y: number; distance: number; ratio: number } | null>(null);
  const spread = (e: TouchEvent) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  const onTouchStart = (e: TouchEvent) => {
    if (tool !== "select") return;
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY, distance: e.touches.length === 2 ? spread(e) : 0, ratio: 1 };
  };
  const onTouchMove = (e: TouchEvent) => {
    if (!touch.current?.distance || e.touches.length !== 2 || !pages.current) return;
    touch.current.ratio = clamp(spread(e) / touch.current.distance, 0.4, 3);
    pages.current.style.transform = `scale(${touch.current.ratio})`;
  };
  const onTouchEnd = (e: TouchEvent) => {
    const start = touch.current;
    if (!start || e.touches.length) return;
    touch.current = null;
    if (start.distance) {
      if (pages.current) pages.current.style.transform = "";
      if (Math.abs(start.ratio - 1) > 0.05) zoomBy(start.ratio);
      return;
    }
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    const fits = !!viewport.current && viewport.current.scrollWidth <= viewport.current.clientWidth + 2;
    if (layout !== "scroll" && fits && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.8) goTo(current + (dx < 0 ? step : -step));
  };

  const list = layout === "scroll" ? Array.from({ length: total }, (_, i) => i + 1) : layout === "double" ? [spreadStart, spreadStart + 1].filter((p) => p <= total) : [current];
  const ready = !!sizes && scale > 0;

  return (
    <div ref={root} style={style} className="relative flex h-dvh flex-col overflow-hidden bg-bg">
      {!zen && (
        <TopToolbar
          book={book} chapter={chapter} current={current} total={total} step={step} goTo={goTo} panel={panel} togglePanel={() => setPanel(!panel)} zoomPercent={Math.round(scale * 75)} zoomBy={zoomBy} setZoom={setZoom}
          layout={layout} setLayout={setLayout} theme={settings.readerTheme} setTheme={(readerTheme) => settings.set({ readerTheme })} rotate={() => setRotation(((rotation + 90) % 360) as Rotation)}
          tool={tool} setTool={setTool} color={color} setColor={setColor} undo={marks.undo} redo={marks.redo} canUndo={marks.canUndo} canRedo={marks.canRedo} bookmarked={!!bookmark} toggleBookmark={() => void toggleBookmark()}
          addNote={addNote} captureQuestions={() => openQuestionImport({ book, chapterId: chapter?.id, page: current })} fullscreen={fullscreen} zen={() => setZen(true)} print={() => setPrinting(true)} download={() => void download()}
        />
      )}
      <div className="relative flex min-h-0 flex-1">
        {panel && !zen && (
          <SidePanel tab={tab} setTab={setTab} onClose={() => setPanel(false)} book={book} doc={doc} chapters={chapters} annotations={marks.annotations} current={current} goTo={goTo} query={query} setQuery={setQuery} onRemoveMark={(a) => marks.remove([a])} />
        )}
        <div
          ref={viewport}
          tabIndex={-1}
          onScroll={onScroll}
          onPointerUp={onPointerUp}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          className={cn("scroll-thin relative min-w-0 flex-1 overflow-auto outline-none", settings.readerTheme === "night" && "pdf-night bg-[#0b0d18]", settings.readerTheme === "comfort" && "pdf-comfort bg-[#e9dfc8] dark:bg-[#2b261c]")}
        >
          {ready && (
            <div ref={pages} dir="ltr" className={cn("mx-auto flex w-max min-w-full origin-top gap-4 p-4 pb-28", layout === "scroll" ? "flex-col items-center" : "items-start justify-center")}>
              {list.map((page) => {
                const size = pageBox(page);
                const near = layout !== "scroll" || Math.abs(page - current) <= NEAR;
                return (
                  <div key={page} data-page={page} style={size} className="relative shrink-0 bg-white shadow-card">
                    {near ? (
                      <PdfPage doc={doc} page={page} width={size.width} height={size.height} rotation={rotation} query={query}>
                        {(hasText) => (
                          <AnnotationLayer
                            page={page} width={size.width} height={size.height} rotation={rotation} tool={tool} color={color} hasText={hasText} annotations={marks.annotations.filter((a) => a.page === page)}
                            onAdd={(a) => { const added = marks.add(a); if (a.kind === "sticky") { setSticky(added); setTool("select"); } }}
                            onErase={(a) => marks.remove([a])} onOpenSticky={setSticky}
                          />
                        )}
                      </PdfPage>
                    ) : <span className="absolute inset-0 grid place-items-center text-sm text-[#7d81a0]">{page}</span>}
                  </div>
                );
              })}
            </div>
          )}
        </div>
        {!zen && <MarkupBar tool={tool} setTool={setTool} color={color} setColor={setColor} undo={marks.undo} redo={marks.redo} canUndo={marks.canUndo} canRedo={marks.canRedo} />}
        {zen && <Button variant="outline" size="icon" aria-label={tr("Leave distraction-free reading")} className="absolute end-4 top-4 z-20 opacity-40 hover:opacity-100 focus-visible:opacity-100" onClick={() => setZen(false)}><Minimize2 /></Button>}
      </div>

      {selection && (
        <SelectionBar
          x={selection.x} y={selection.y} onHighlight={() => markSelection("highlight", HIGHLIGHTS[0].value)} onUnderline={() => markSelection("underline", PENS[0].value)} onImportant={() => markSelection("important", "#e03131")}
          onCopy={() => void navigator.clipboard.writeText(selection.text).then(() => { toast.success(tr("Copied")); setSelection(null); })} onNote={addNote} onCard={() => void addCard(selection.text)}
        />
      )}
      {sticky && <StickyDialog key={sticky.id} note={sticky} onClose={() => setSticky(null)} onSave={(text) => marks.update(sticky, { text })} onDelete={() => marks.remove([sticky])} />}
      {printing && <PrintDialog doc={doc} current={current} onClose={() => setPrinting(false)} />}
      <QuestionImport />
      <BookEditor />
    </div>
  );
}

interface SelectionBarProps {
  x: number;
  y: number;
  onHighlight: () => void;
  onUnderline: () => void;
  onImportant: () => void;
  onCopy: () => void;
  onNote: () => void;
  onCard: () => void;
}

function SelectionBar({ x, y, onHighlight, onUnderline, onImportant, onCopy, onNote, onCard }: SelectionBarProps) {
  const actions = [
    { label: tr("Highlight"), icon: Highlighter, run: onHighlight },
    { label: tr("Underline"), icon: Underline, run: onUnderline },
    { label: tr("Mark as important"), icon: Flag, run: onImportant },
    { label: tr("Copy"), icon: Copy, run: onCopy },
    { label: tr("Write a note"), icon: NotebookPen, run: onNote },
    { label: tr("Make a flashcard"), icon: Layers, run: onCard },
  ];
  return (
    <div role="toolbar" aria-label={tr("Selected text")} style={{ left: x, top: y }} className="absolute z-40 flex -translate-x-1/2 -translate-y-[calc(100%+8px)] animate-pop gap-0.5 rounded-xl border bg-raised p-1 shadow-lift">
      {actions.map(({ label, icon: Icon, run }) => <button key={label} type="button" title={tr(label)} aria-label={tr(label)} onPointerDown={(e) => e.preventDefault()} onClick={run} className="grid size-9 place-items-center rounded-lg text-ink-soft hover:bg-muted hover:text-ink"><Icon className="size-4" /></button>)}
    </div>
  );
}

function StickyDialog({ note, onClose, onSave, onDelete }: { note: Annotation; onClose: () => void; onSave: (text: string) => void; onDelete: () => void }) {
  const [text, setText] = useState(note.text ?? "");
  const finish = () => {
    if (!text.trim()) onDelete();
    else if (text !== note.text) onSave(text);
    onClose();
  };
  return (
    <Dialog open side="end" onOpenChange={(open) => !open && finish()} title={tr("Sticky note, page {0}", note.page)} footer={<><Button variant="ghost" className="me-auto text-bad" onClick={() => { onDelete(); onClose(); }}><Trash2 /> {tr("Delete note")}</Button><Button onClick={finish}>{tr("Save note")}</Button></>}>
      <Textarea autoFocus aria-label={tr("Note text")} className="min-h-40" value={text} onChange={(e) => setText(e.target.value)} />
    </Dialog>
  );
}
