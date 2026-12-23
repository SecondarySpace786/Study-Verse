"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ChevronDown, ListTree, Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { nameOf, otherNameOf, tr } from "@/lib/i18n";
import { ChapterEditor, openChapterEditor } from "@/components/books/chapter-editor";
import { ChapterRow } from "@/components/books/chapter-row";
import { EmptyState, PageHeader, PageSkeleton, SubjectBadge, subjectStyle } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Chip, Input } from "@/components/ui/fields";
import { useBooks, useChapters, useSubjectMap } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { matches } from "@/lib/text";
import { cn } from "@/lib/utils";
import { STATUS_META } from "@/components/shared/bits";
import { PREP_STATUSES, type Book, type PrepStatus } from "@/types";

export function useChapterCounts() {
  return useLiveQuery(async () => {
    const count = (ids: (string | undefined)[]) => ids.reduce<Record<string, number>>((all, id) => (id ? { ...all, [id]: (all[id] ?? 0) + 1 } : all), {});
    const [notes, questions] = await Promise.all([db.notes.filter((n) => !n.deletedAt && !!n.chapterId).toArray(), db.questions.filter((q) => q.important).toArray()]);
    return { notes: count(notes.map((n) => n.chapterId)), important: count(questions.map((q) => q.chapterId)) };
  }, []);
}

export function ChapterList({ book, filter = () => true }: { book: Book; filter?: (status: PrepStatus, title: string) => boolean }) {
  const chapters = useChapters(book.id);
  const counts = useChapterCounts();
  if (!chapters) return <div className="skeleton m-4 h-24" />;
  const shown = chapters.filter((c) => filter(c.status, c.title));
  if (!shown.length) {
    return (
      <EmptyState compact icon={ListTree} title={chapters.length ? tr("No chapters match") : tr("No chapters yet")} body={chapters.length ? tr("Change the filter to see more.") : book.totalPages ? tr("Add each chapter with its first and last page.") : tr("Upload the PDF first, then add its chapters.")}>
        {!chapters.length && book.totalPages > 0 && <Button size="sm" onClick={() => openChapterEditor(book, 0)}><Plus /> {tr("Add chapter")}</Button>}
      </EmptyState>
    );
  }
  return <div className="divide-y">{shown.map((c) => <ChapterRow key={c.id} chapter={c} book={book} siblings={chapters} notes={counts?.notes[c.id]} important={counts?.important[c.id]} />)}</div>;
}

export function ChaptersView() {
  const books = useBooks();
  const subjects = useSubjectMap();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<PrepStatus | "all">("all");
  const [closed, setClosed] = useState<string[]>([]);
  if (!books) return <PageSkeleton />;
  return (
    <>
      <PageHeader title={tr("Chapters")} subtitle={tr("Every chapter of every book. Each link opens the exact PDF page.")} />
      <div className="mb-5 space-y-3">
        <Input type="search" dir="auto" placeholder={tr("Search chapter titles")} aria-label={tr("Search chapter titles")} value={query} onChange={(e) => setQuery(e.target.value)} className="max-w-md" />
        <div className="scroll-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <Chip active={status === "all"} onClick={() => setStatus("all")}>{tr("All")}</Chip>
          {PREP_STATUSES.map((s) => <Chip key={s} active={status === s} onClick={() => setStatus(s)}><span className={cn("size-2 rounded-full", STATUS_META[s].dot)} />{tr(STATUS_META[s].label)}</Chip>)}
        </div>
      </div>
      <div className="space-y-5">
        {books.map((book) => {
          const open = !closed.includes(book.id);
          return (
            <section key={book.id} style={subjectStyle(book.color ?? subjects.get(book.subjectId)?.color)} className="card overflow-hidden">
              <header className="flex items-center gap-3 border-b bg-sub-soft px-3 py-3 sm:px-5">
                <SubjectBadge subject={subjects.get(book.subjectId)} className="bg-surface" />
                <Link href={`/book?id=${book.id}`} className="min-w-0 flex-1">
                  <h2 className="truncate text-lg font-bold">{nameOf(book)}</h2>
                  <span className="urdu block truncate text-sm text-ink-soft" lang="ur">{otherNameOf(book)}</span>
                </Link>
                {book.totalPages > 0 && <Button variant="ghost" size="icon-sm" aria-label={tr("Add a chapter to {0}", nameOf(book))} onClick={() => openChapterEditor(book, Date.now())}><Plus /></Button>}
                <Button variant="ghost" size="icon-sm" aria-label={open ? tr("Hide chapters") : tr("Show chapters")} aria-expanded={open} onClick={() => setClosed(open ? [...closed, book.id] : closed.filter((id) => id !== book.id))}><ChevronDown className={cn("transition-transform", open && "rotate-180")} /></Button>
              </header>
              {open && <ChapterList book={book} filter={(s, title) => (status === "all" || s === status) && matches(query, title)} />}
            </section>
          );
        })}
      </div>
      <ChapterEditor />
    </>
  );
}
