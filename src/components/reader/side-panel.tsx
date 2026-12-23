"use client";

import { useLiveQuery } from "dexie-react-hooks";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { Bookmark, Highlighter, Images, ListTree, LoaderCircle, ScanText, Search, SquarePen, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { EmptyState, StatusDot, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { db } from "@/lib/db";
import { toPrinted } from "@/lib/pages";
import { matches, snippet } from "@/lib/text";
import { cn } from "@/lib/utils";
import { recognize, type OcrLanguage } from "@/services/ocr";
import { renderToCanvas } from "@/services/pdf";
import { getPageText, saveOcrText } from "@/services/pdf-cache";
import type { Annotation, Book, Chapter } from "@/types";

export type PanelTab = "chapters" | "pages" | "bookmarks" | "marks" | "search";

interface PanelProps {
  tab: PanelTab;
  setTab: (tab: PanelTab) => void;
  onClose: () => void;
  book: Book;
  doc: PDFDocumentProxy;
  chapters: Chapter[];
  annotations: Annotation[];
  current: number;
  goTo: (page: number) => void;
  query: string;
  setQuery: (query: string) => void;
  onRemoveMark: (annotation: Annotation) => void;
}

const TABS = [
  { id: "chapters", label: "Chapters", icon: ListTree },
  { id: "pages", label: "Page thumbnails", icon: Images },
  { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
  { id: "marks", label: "Highlights and notes", icon: Highlighter },
  { id: "search", label: "Search in book", icon: Search },
] as const;

export function SidePanel(props: PanelProps) {
  const { tab, setTab, onClose } = props;
  return (
    <aside className="absolute inset-y-0 start-0 z-20 flex w-[min(20rem,88vw)] flex-col border-e bg-surface shadow-lift md:static md:shrink-0 md:shadow-none">
      <div className="flex items-center gap-1 border-b p-2" role="tablist" aria-label={tr("Book panel")}>
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} aria-label={tr(label)} title={tr(label)} onClick={() => setTab(id)} className={cn("grid h-10 flex-1 place-items-center rounded-lg text-ink-soft transition hover:bg-muted", tab === id && "bg-sub-soft text-sub-text")}>
            <Icon className="size-4.5" />
          </button>
        ))}
        <button type="button" aria-label={tr("Close panel")} onClick={onClose} className="grid size-10 place-items-center rounded-lg text-ink-soft hover:bg-muted"><X className="size-4.5" /></button>
      </div>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-2" role="tabpanel">
        {tab === "chapters" && <ChapterTab {...props} />}
        {tab === "pages" && <PagesTab {...props} />}
        {tab === "bookmarks" && <BookmarksTab {...props} />}
        {tab === "marks" && <MarksTab {...props} />}
        {tab === "search" && <SearchTab {...props} />}
      </div>
    </aside>
  );
}

function ChapterTab({ chapters, current, goTo }: PanelProps) {
  if (!chapters.length) return <EmptyState compact icon={ListTree} title={tr("No chapters yet")} body={tr("Add chapters on the book page to jump between them here.")} />;
  return (
    <ul className="space-y-1">
      {chapters.map((c, i) => {
        const active = current >= c.startPage && current <= c.endPage;
        return (
          <li key={c.id} className={cn("rounded-xl", active && "bg-sub-soft")}>
            <button type="button" onClick={() => goTo(c.startPage)} aria-current={active || undefined} className="flex w-full items-baseline gap-2.5 rounded-xl px-3 py-2 text-start hover:bg-muted/70">
              <span className="text-xs font-bold tabular-nums text-sub-text">{i + 1}</span>
              <span className="min-w-0 flex-1"><Text className="block text-sm font-semibold">{c.title}</Text><StatusDot status={c.status} /></span>
              <span className="text-xs tabular-nums text-ink-soft">{c.startPage}</span>
            </button>
            {c.exerciseStart && <button type="button" onClick={() => goTo(c.exerciseStart!)} className="mb-1 ms-8 inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs font-semibold text-sub-text hover:bg-muted"><SquarePen className="size-3.5" /> {tr("Exercise, page {0}", c.exerciseStart)}</button>}
          </li>
        );
      })}
    </ul>
  );
}

function Thumb({ doc, page, active, onClick }: { doc: PDFDocumentProxy; page: number; active: boolean; onClick: () => void }) {
  const holder = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (active) button.current?.scrollIntoView({ block: "nearest" });
  }, [active]);
  useEffect(() => {
    const element = holder.current!;
    let live = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      doc.getPage(page).then((p) => renderToCanvas(p, 150)).then((canvas) => {
        canvas.className = "block w-full";
        if (live) element.replaceChildren(canvas);
      }).catch(() => undefined);
    }, { rootMargin: "200px" });
    observer.observe(element);
    return () => {
      live = false;
      observer.disconnect();
    };
  }, [doc, page]);
  return (
    <button ref={button} type="button" aria-label={tr("Page {0}", page)} aria-current={active || undefined} onClick={onClick} className="text-center">
      <span ref={holder} className={cn("block min-h-32 overflow-hidden rounded-lg border-2 bg-muted", active && "border-sub")} />
      <span className="text-xs tabular-nums text-ink-soft">{page}</span>
    </button>
  );
}

function PagesTab({ doc, current, goTo }: PanelProps) {
  return <div className="grid grid-cols-2 gap-3 p-1">{Array.from({ length: doc.numPages }, (_, i) => <Thumb key={i} doc={doc} page={i + 1} active={current === i + 1} onClick={() => goTo(i + 1)} />)}</div>;
}

function BookmarksTab({ book, goTo }: PanelProps) {
  const bookmarks = useLiveQuery(() => db.bookmarks.where({ bookId: book.id }).sortBy("page"), [book.id]);
  if (!bookmarks?.length) return <EmptyState compact icon={Bookmark} title={tr("No bookmarks")} body={tr("Use the bookmark button, or press B, to save a page.")} />;
  return (
    <ul className="space-y-1">
      {bookmarks.map((b) => (
        <li key={b.id} className="group flex items-center rounded-xl hover:bg-muted/70">
          <button type="button" onClick={() => goTo(b.page)} className="min-w-0 flex-1 px-3 py-2 text-start"><Text className="block truncate text-sm font-semibold">{tr(b.label)}</Text><span className="text-xs text-ink-soft">{tr("PDF page {0}", b.page)}</span></button>
          <Button variant="ghost" size="icon-sm" aria-label={tr("Remove bookmark")} onClick={() => void db.bookmarks.delete(b.id)}><Trash2 /></Button>
        </li>
      ))}
    </ul>
  );
}

const MARK_NAMES: Record<Annotation["kind"], string> = { highlight: "Highlight", underline: "Underline", important: "Important", ink: "Drawing", sticky: "Sticky note" };

function MarksTab({ annotations, goTo, onRemoveMark }: PanelProps) {
  if (!annotations.length) return <EmptyState compact icon={Highlighter} title={tr("Nothing marked yet")} body={tr("Pick a tool from the toolbar and mark the page.")} />;
  return (
    <ul className="space-y-1">
      {[...annotations].sort((a, b) => a.page - b.page || a.createdAt - b.createdAt).map((a) => (
        <li key={a.id} className="flex items-center rounded-xl hover:bg-muted/70">
          <button type="button" onClick={() => goTo(a.page)} className="flex min-w-0 flex-1 gap-3 px-3 py-2 text-start">
            <span className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: a.kind === "important" ? "#e03131" : a.color }} />
            <span className="min-w-0"><span className="block text-xs text-ink-soft">{tr("{0}, page {1}", tr(MARK_NAMES[a.kind]), a.page)}</span>{a.text && <Text className="line-clamp-3 text-sm font-medium">{a.text}</Text>}</span>
          </button>
          <Button variant="ghost" size="icon-sm" aria-label={tr("Remove mark")} onClick={() => onRemoveMark(a)}><Trash2 /></Button>
        </li>
      ))}
    </ul>
  );
}

function SearchTab({ book, doc, chapters, current, goTo, query, setQuery }: PanelProps) {
  const [input, setInput] = useState(query);
  const [indexing, setIndexing] = useState(0);
  const [ocr, setOcr] = useState<{ done: number; total: number }>();
  const [language, setLanguage] = useState<OcrLanguage>(book.medium === "English" ? "eng" : "urd");
  const stopped = useRef(false);
  const texts = useLiveQuery(() => db.pageText.where({ bookId: book.id }).sortBy("page"), [book.id]);
  useEffect(() => () => void (stopped.current = true), []);

  const known = texts?.length ?? 0;
  const empty = texts?.filter((t) => !t.text).length ?? 0;
  const results = query ? (texts ?? []).filter((t) => t.text && matches(query, t.text)) : [];
  const chapter = chapters.find((c) => current >= c.startPage && current <= c.endPage);

  const search = async (event: FormEvent) => {
    event.preventDefault();
    setQuery(input.trim());
    if (!input.trim() || known >= doc.numPages) return;
    stopped.current = false;
    for (let page = 1; page <= doc.numPages && !stopped.current; page++) {
      await getPageText(book, doc, page);
      if (page % 10 === 0) setIndexing(Math.round((page / doc.numPages) * 100));
    }
    setIndexing(0);
  };

  const read = async (from: number, to: number) => {
    stopped.current = false;
    const total = to - from + 1;
    try {
      for (let page = from; page <= to && !stopped.current; page++) {
        setOcr({ done: page - from, total });
        const canvas = await renderToCanvas(await doc.getPage(page), 1800);
        const text = await recognize(canvas, language, (fraction) => setOcr({ done: page - from + fraction, total }));
        await saveOcrText(book.id, page, text);
      }
      if (!stopped.current) toast.success(total === 1 ? tr("Page text saved for search") : tr("{0} pages saved for search", total));
    } catch (error) {
      console.error(error);
      toast.error(tr("Text recognition could not start"), { description: tr("The first use of each language needs an internet connection.") });
    } finally {
      setOcr(undefined);
    }
  };

  return (
    <div className="space-y-3 p-1">
      <form onSubmit={search} className="flex gap-2">
        <Input type="search" dir="auto" placeholder={tr("Word or phrase")} aria-label={tr("Search in this book")} value={input} onChange={(e) => { setInput(e.target.value); if (!e.target.value) setQuery(""); }} />
        <Button type="submit" size="icon" className="size-11" aria-label={tr("Search")}><Search /></Button>
      </form>
      {indexing > 0 && <div className="space-y-1.5"><p className="text-xs text-ink-soft">{tr("Reading the book’s text, {0}%", indexing)}</p><ProgressBar value={indexing} label={tr("Indexing")} /></div>}
      {query && !indexing && <p className="text-sm font-semibold">{tr("{0} {1} found", results.length, results.length === 1 ? tr("page") : tr("pages"))}</p>}
      <ul className="space-y-1">
        {results.map((r) => (
          <li key={r.id}><button type="button" onClick={() => goTo(r.page)} className="w-full rounded-xl px-3 py-2 text-start hover:bg-muted/70"><span className="text-xs font-bold text-sub-text">{tr("Page {0}{1}", r.page, toPrinted(book, r.page) !== null && tr(", printed {0}", toPrinted(book, r.page)))}</span><Text className="line-clamp-2 text-sm text-ink-soft">{snippet(r.text, query)}</Text></button></li>
        ))}
      </ul>
      {empty > 0 && (
        <section className="rounded-2xl bg-muted/70 p-3.5">
          <h3 className="flex items-center gap-2 text-sm font-bold"><ScanText className="size-4" /> {tr("{0} pages are scanned images", empty)}</h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">{tr("Text recognition makes them searchable. It runs on this device and Urdu results can contain mistakes.")}</p>
          {ocr ? (
            <div className="mt-3 space-y-2">
              <ProgressBar value={(ocr.done / ocr.total) * 100} label={tr("Text recognition")} />
              <p className="flex items-center gap-2 text-xs"><LoaderCircle className="size-3.5 animate-spin" /> {tr("Page {0} of {1}", Math.min(ocr.total, Math.floor(ocr.done) + 1), ocr.total)}</p>
              <Button size="sm" variant="outline" onClick={() => { stopped.current = true; }}>{tr("Stop after this page")}</Button>
            </div>
          ) : (
            <div className="mt-3 grid gap-2">
              <Select aria-label={tr("Language of the page")} value={language} onChange={(e) => setLanguage(e.target.value as OcrLanguage)}><option value="urd">{tr("Urdu")}</option><option value="ara">{tr("Arabic")}</option><option value="eng">{tr("English")}</option><option value="urd+eng">{tr("Urdu and English")}</option></Select>
              <div className="flex gap-2"><Button size="sm" variant="outline" className="flex-1" onClick={() => void read(current, current)}>{tr("This page")}</Button>{chapter && <Button size="sm" variant="outline" className="flex-1" onClick={() => void read(chapter.startPage, chapter.endPage)}>{tr("This chapter")}</Button>}</div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
