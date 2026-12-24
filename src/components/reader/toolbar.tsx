"use client";

import {
  ArrowLeft, Bookmark, BookOpen, ChevronLeft, ChevronRight, Columns2, Download, Eraser, Expand, Eye, File, Flag, GalleryVertical, Highlighter, ListPlus, Maximize, Minus, Moon, MoreVertical,
  MousePointer2, NotebookPen, PanelLeft, PenLine, Plus, Printer, Redo2, RefreshCw, RotateCw, Scan, StickyNote, Sun, Underline, Undo2, Brush, type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { nameOf, tr } from "@/lib/i18n";
import { HIGHLIGHTS, PENS, type Tool } from "@/components/reader/geometry";
import { RefreshButton } from "@/components/sync/refresh-button";
import { useRefresh } from "@/components/sync/use-refresh";
import { Text } from "@/components/shared/bits";
import { Input } from "@/components/ui/fields";
import { Menu } from "@/components/ui/menu";
import { Tooltip } from "@/components/ui/tooltip";
import { bookHref } from "@/lib/links";
import { toPdf, toPrinted } from "@/lib/pages";
import { cn } from "@/lib/utils";
import type { Settings } from "@/stores/settings";
import type { Book, Chapter } from "@/types";

export interface ToolbarProps {
  book: Book;
  chapter?: Chapter;
  current: number;
  total: number;
  step: number;
  goTo: (page: number) => void;
  panel: boolean;
  togglePanel: () => void;
  zoomPercent: number;
  zoomBy: (factor: number) => void;
  setZoom: (zoom: Settings["zoom"]) => void;
  layout: Settings["readerLayout"];
  setLayout: (layout: Settings["readerLayout"]) => void;
  theme: Settings["readerTheme"];
  setTheme: (theme: Settings["readerTheme"]) => void;
  rotate: () => void;
  tool: Tool;
  setTool: (tool: Tool) => void;
  color: string;
  setColor: (color: string) => void;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
  bookmarked: boolean;
  toggleBookmark: () => void;
  addNote: () => void;
  captureQuestions: () => void;
  fullscreen: () => void;
  zen: () => void;
  print: () => void;
  download: () => void;
}

function IconButton({ icon: Icon, label, active, disabled, onClick, className }: { icon: LucideIcon; label: string; active?: boolean; disabled?: boolean; onClick: () => void; className?: string }) {
  return (
    <Tooltip label={tr(label)}>
      <button type="button" aria-label={tr(label)} aria-pressed={active} disabled={disabled} onClick={onClick} className={cn("grid size-10 shrink-0 place-items-center rounded-lg text-ink-soft transition hover:bg-muted hover:text-ink disabled:opacity-35", active && "bg-sub-soft text-sub-text", className)}>
        <Icon className={cn("size-4.5", active && label.includes("bookmark") && "fill-current")} />
      </button>
    </Tooltip>
  );
}

/** Accepts a printed page number when the book's numbering is known, otherwise a PDF page. */
function PageBox({ book, current, total, goTo }: Pick<ToolbarProps, "book" | "current" | "total" | "goTo">) {
  const [draft, setDraft] = useState<string | null>(null);
  const [printed, setPrinted] = useState(false);
  const shown = printed ? (toPrinted(book, current) ?? "") : current;
  const submit = () => {
    const number = Number(draft);
    const page = draft === null || !number ? null : printed ? toPdf(book, number) : number;
    setDraft(null);
    if (page && page >= 1 && page <= total) goTo(page);
  };
  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-center gap-1.5">
      <Input aria-label={printed ? tr("Printed page number") : tr("PDF page number")} inputMode="numeric" className="h-9 w-14 px-1 text-center tabular-nums" value={draft ?? shown} onFocus={(e) => e.target.select()} onChange={(e) => setDraft(e.target.value.replace(/\D/g, ""))} onBlur={submit} />
      {book.anchors.length > 0 ? (
        <Tooltip label={printed ? tr("Showing printed page numbers") : tr("Showing PDF page numbers")}><button type="button" onClick={() => setPrinted(!printed)} className="whitespace-nowrap rounded-lg px-1.5 py-1 text-xs font-semibold text-ink-soft hover:bg-muted">{printed ? tr("in book") : tr("of {0}", total)}</button></Tooltip>
      ) : <span className="text-xs text-ink-soft">{tr("of {0}", total)}</span>}
    </form>
  );
}

export function TopToolbar(props: ToolbarProps) {
  const { book, chapter, current, total, step, goTo, layout, setLayout, theme, setTheme, zoomPercent, zoomBy, setZoom } = props;
  const layouts: [Settings["readerLayout"], string, LucideIcon][] = [["scroll", "Continuous scrolling", GalleryVertical], ["single", "Single page", File], ["double", "Two pages", Columns2]];
  const themes: [Settings["readerTheme"], string, LucideIcon][] = [["normal", "Normal page", Sun], ["comfort", "Eye comfort", Eye], ["night", "Night reading", Moon]];
  const refresh = useRefresh();
  return (
    <header className="z-30 border-b bg-surface">
      <div className="flex h-14 items-center gap-1 px-2 sm:px-3">
        <Tooltip label={tr("Back to book page")}><Link href={book.kind === "paper" ? "/past-papers" : bookHref(book.id)} aria-label={tr("Back to book page")} className="grid size-10 shrink-0 place-items-center rounded-lg text-ink-soft hover:bg-muted"><ArrowLeft className="size-5 rtl:rotate-180" /></Link></Tooltip>
        <IconButton icon={PanelLeft} label={tr("Chapters, pages and search")} active={props.panel} onClick={props.togglePanel} />
        <div className="mx-1 min-w-0 flex-1 max-sm:hidden">
          <p className="truncate text-sm font-bold leading-tight">{nameOf(book)}</p>
          {chapter && <Text className="block truncate text-xs text-ink-soft [&.urdu]:-my-1.5">{chapter.title}</Text>}
        </div>
        <div className="flex items-center max-sm:mx-auto">
          <IconButton icon={ChevronLeft} label={tr("Previous page")} disabled={current <= 1} onClick={() => goTo(current - step)} />
          <PageBox book={book} current={current} total={total} goTo={goTo} />
          <IconButton icon={ChevronRight} label={tr("Next page")} disabled={current >= total} onClick={() => goTo(current + step)} />
        </div>
        <div className="flex items-center max-lg:hidden">
          <span className="mx-1 h-6 w-px bg-line" />
          <IconButton icon={Minus} label={tr("Zoom out")} onClick={() => zoomBy(1 / 1.15)} />
          <span className="w-12 text-center text-xs font-semibold tabular-nums">{zoomPercent}%</span>
          <IconButton icon={Plus} label={tr("Zoom in")} onClick={() => zoomBy(1.15)} />
          <IconButton icon={Expand} label={tr("Fit to width")} onClick={() => setZoom("width")} />
          <IconButton icon={Scan} label={tr("Fit to screen")} onClick={() => setZoom("page")} />
          <span className="mx-1 h-6 w-px bg-line" />
          {layouts.map(([id, label, icon]) => <IconButton key={id} icon={icon} label={tr(label)} active={layout === id} onClick={() => setLayout(id)} />)}
          <span className="mx-1 h-6 w-px bg-line" />
          {themes.map(([id, label, icon]) => <IconButton key={id} icon={icon} label={tr(label)} active={theme === id} onClick={() => setTheme(id)} />)}
        </div>
        <span className="mx-1 h-6 w-px bg-line max-sm:hidden" />
        <RefreshButton className="max-sm:hidden" />
        <IconButton icon={Bookmark} label={props.bookmarked ? tr("Remove bookmark") : tr("Add bookmark")} active={props.bookmarked} onClick={props.toggleBookmark} />
        <IconButton icon={NotebookPen} label={tr("Write a note")} onClick={props.addNote} className="max-sm:hidden" />
        <Menu
          trigger={<button type="button" aria-label={tr("More reading options")} className="grid size-10 shrink-0 place-items-center rounded-lg text-ink-soft hover:bg-muted"><MoreVertical className="size-4.5" /></button>}
          actions={[
            { label: tr("Refresh & Sync"), icon: RefreshCw, onSelect: () => void refresh.run() },
            { label: tr("Write a note"), icon: NotebookPen, onSelect: props.addNote },
            { label: tr("Capture questions"), icon: ListPlus, onSelect: props.captureQuestions },
            { label: tr("Zoom in"), icon: Plus, onSelect: () => zoomBy(1.25), separated: true },
            { label: tr("Zoom out"), icon: Minus, onSelect: () => zoomBy(0.8) },
            { label: tr("Fit to width"), icon: Expand, onSelect: () => setZoom("width") },
            { label: tr("Rotate page"), icon: RotateCw, onSelect: props.rotate },
            { label: layout === "scroll" ? tr("Single page view") : tr("Continuous scrolling"), icon: layout === "scroll" ? File : GalleryVertical, onSelect: () => setLayout(layout === "scroll" ? "single" : "scroll") },
            { label: theme === "night" ? tr("Normal page") : tr("Night reading"), icon: theme === "night" ? Sun : Moon, onSelect: () => setTheme(theme === "night" ? "normal" : "night") },
            { label: theme === "comfort" ? tr("Normal page colour") : tr("Eye comfort"), icon: Eye, onSelect: () => setTheme(theme === "comfort" ? "normal" : "comfort") },
            { label: tr("Distraction-free"), icon: BookOpen, onSelect: props.zen, separated: true },
            { label: tr("Full screen"), icon: Maximize, onSelect: props.fullscreen },
            { label: tr("Print pages"), icon: Printer, onSelect: props.print, separated: true },
            { label: tr("Download PDF"), icon: Download, onSelect: props.download },
          ]}
        />
      </div>
    </header>
  );
}

const TOOLS: { id: Tool; label: string; icon: LucideIcon }[] = [
  { id: "select", label: "Select text", icon: MousePointer2 },
  { id: "highlight", label: "Highlight", icon: Highlighter },
  { id: "underline", label: "Underline", icon: Underline },
  { id: "important", label: "Mark as important", icon: Flag },
  { id: "pencil", label: "Pencil", icon: PenLine },
  { id: "marker", label: "Marker", icon: Brush },
  { id: "sticky", label: "Sticky note", icon: StickyNote },
  { id: "eraser", label: "Eraser", icon: Eraser },
];

export function MarkupBar({ tool, setTool, color, setColor, undo, redo, canUndo, canRedo }: Pick<ToolbarProps, "tool" | "setTool" | "color" | "setColor" | "undo" | "redo" | "canUndo" | "canRedo">) {
  const swatches = tool === "pencil" || tool === "underline" ? PENS : tool === "highlight" || tool === "marker" || tool === "sticky" ? HIGHLIGHTS : [];
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-3 z-20 flex justify-center px-2 pb-[env(safe-area-inset-bottom)]">
      <div className="pointer-events-auto flex max-w-full flex-col items-center gap-2">
        {swatches.length > 0 && (
          <div className="flex animate-pop gap-2 rounded-full border bg-raised px-3 py-2 shadow-lift" role="radiogroup" aria-label={tr("Colour")}>
            {swatches.map(({ name, value }) => <button key={value} type="button" role="radio" aria-checked={color === value} aria-label={name} title={name} onClick={() => setColor(value)} style={{ background: value }} className={cn("size-7 rounded-full ring-offset-2 ring-offset-raised transition hover:scale-110", color === value && "ring-2 ring-ink")} />)}
          </div>
        )}
        <div className="scroll-thin flex max-w-full overflow-x-auto rounded-2xl border bg-raised p-1 shadow-lift" role="toolbar" aria-label={tr("Markup tools")}>
          {TOOLS.map(({ id, label, icon }) => <IconButton key={id} icon={icon} label={tr(label)} active={tool === id} onClick={() => setTool(id)} />)}
          <span className="mx-1 my-2 w-px shrink-0 bg-line" />
          <IconButton icon={Undo2} label={tr("Undo")} disabled={!canUndo} onClick={undo} />
          <IconButton icon={Redo2} label={tr("Redo")} disabled={!canRedo} onClick={redo} />
        </div>
      </div>
    </div>
  );
}
