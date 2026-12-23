"use client";

import { Bookmark, GripVertical, Heart, MoreVertical } from "lucide-react";
import Link from "next/link";
import type { HTMLAttributes, ReactNode } from "react";
import { nameOf, otherNameOf, tr } from "@/lib/i18n";
import { BookCover } from "@/components/books/cover";
import { openBookEditor, useBookActions } from "@/components/books/use-book-actions";
import { subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { ProgressBar } from "@/components/ui/progress";
import { db } from "@/lib/db";
import { bookHref, readerHref } from "@/lib/links";
import { bookReading } from "@/lib/stats";
import { cn } from "@/lib/utils";
import type { Book, Chapter, Subject } from "@/types";

interface BookCardProps {
  book: Book;
  subject: Subject | undefined;
  chapters: Chapter[];
  view: "grid" | "list";
  dragHandle?: HTMLAttributes<HTMLButtonElement>;
}

function Toggle({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-label={tr(label)} aria-pressed={on} onClick={onClick} className={cn("grid size-9 place-items-center rounded-lg text-ink-faint transition hover:bg-muted hover:text-ink [&_svg]:size-4.5", on && "text-sub-text [&_svg]:fill-current")}>
      {children}
    </button>
  );
}

export function BookCard({ book, subject, chapters, view, dragHandle }: BookCardProps) {
  const actions = useBookActions();
  const progress = bookReading(book);
  const completed = chapters.filter((c) => c.completedAt).length;
  const ready = book.totalPages > 0;
  const list = view === "list";

  const tools = (
    <div className="flex items-center">
      <Toggle on={book.bookmarked} label={tr("Bookmark {0}", nameOf(book))} onClick={() => void db.books.update(book.id, { bookmarked: !book.bookmarked })}><Bookmark /></Toggle>
      <Toggle on={book.favorite} label={tr("Favourite {0}", nameOf(book))} onClick={() => void db.books.update(book.id, { favorite: !book.favorite })}><Heart /></Toggle>
      <Menu
        trigger={<button type="button" aria-label={tr("More actions for {0}", nameOf(book))} className="grid size-9 place-items-center rounded-lg text-ink-faint transition hover:bg-muted hover:text-ink"><MoreVertical className="size-4.5" /></button>}
        actions={actions(book)}
      />
      {dragHandle && (
        <button type="button" aria-label={tr("Move {0}", nameOf(book))} className="grid size-9 cursor-grab touch-none place-items-center rounded-lg text-ink-faint transition hover:bg-muted hover:text-ink active:cursor-grabbing" {...dragHandle}>
          <GripVertical className="size-4.5" />
        </button>
      )}
    </div>
  );

  const names = (
    <Link href={bookHref(book.id)} className="group/name block min-w-0">
      <h3 className={cn("line-clamp-2 text-[1.05rem] font-bold leading-snug decoration-2 underline-offset-4 group-hover/name:underline", !list && "min-h-[2.9rem]")}>{nameOf(book)}</h3>
      <span dir="rtl" lang="ur" className={cn("urdu block truncate py-0.5 text-ink-soft", list ? "text-start text-sm rtl:text-start" : "text-end text-base")}>{otherNameOf(book) || "\u00a0"}</span>
    </Link>
  );

  const progressBlock = (
    <div>
      <div className="mb-1.5 flex justify-between gap-2 text-xs font-semibold text-ink-soft">
        <span>{tr("{0} of {1} {2} done", completed, chapters.length, tr("chapters"))}</span>
        <span className="tabular-nums text-ink">{progress}%</span>
      </div>
      <ProgressBar value={progress} label={tr("{0} reading progress", nameOf(book))} />
    </div>
  );

  const buttons = ready ? (
    <>
      <Button variant="sub" size="sm" asChild className="flex-1"><Link href={readerHref(book.id, book.lastPage)}>{tr(book.lastOpenedAt ? "Continue Reading" : "Start reading")}</Link></Button>
      <Button variant="tint" size="sm" asChild><Link href={bookHref(book.id)}>{tr("Open book")}</Link></Button>
    </>
  ) : (
    <Button variant="sub" size="sm" className="flex-1" onClick={() => openBookEditor({ type: "replace", book })}>{tr("Upload PDF")}</Button>
  );

  if (list) {
    return (
      <article style={subjectStyle(book.color ?? subject?.color)} className="card grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-4 gap-y-3 p-3 pe-2 md:grid-cols-[3.5rem_minmax(0,1.4fr)_minmax(0,1fr)_auto_auto]">
        <BookCover book={book} subject={subject} />
        <div className="min-w-0">
          {names}
          <p className="truncate text-xs text-ink-soft">{tr("{0}, {1}. {2} pages", tr(book.klass), tr(book.board), book.totalPages || tr("No"))}</p>
        </div>
        <div className="max-md:order-4 max-md:col-span-3">{progressBlock}</div>
        <div className="flex gap-2 max-md:order-5 max-md:col-span-3">{buttons}</div>
        <div className="max-md:order-3">{tools}</div>
      </article>
    );
  }

  return (
    <article style={subjectStyle(book.color ?? subject?.color)} className="card group flex h-full flex-col overflow-hidden transition duration-300 hover:shadow-lift">
      <div className="relative bg-sub-soft">
        <div className="absolute inset-x-0 bottom-0 h-3 bg-sub/85" aria-hidden />
        <Link href={bookHref(book.id)} tabIndex={-1} aria-hidden className="relative mx-auto block w-[52%] max-w-44 pb-3 pt-6">
          <BookCover book={book} subject={subject} className="origin-bottom transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-hover:-rotate-2" />
        </Link>
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div>
          {names}
          <Text as="p" className="mt-1 truncate text-xs text-ink-soft">{`${tr(book.klass)}${tr(", ")}${tr(book.board)}`}</Text>
          <p className="mt-0.5 text-xs text-ink-soft">{ready ? `${chapters.length} ${tr("chapters")}, ${book.totalPages} ${tr("pages")}` : tr("PDF not added yet")}</p>
        </div>
        <div className="mt-auto">{progressBlock}</div>
        <div className="flex gap-2">{buttons}</div>
        <div className="-mx-1.5 -mb-1.5 flex justify-between border-t pt-1.5">{tools}</div>
      </div>
    </article>
  );
}
