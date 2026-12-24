"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Bookmark, BookOpen, FileText, History, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { dateLocale, nameOf, tr } from "@/lib/i18n";
import { BookEditor } from "@/components/books/book-editor";
import { BookCover } from "@/components/books/cover";
import { openBookEditor, useBookActions } from "@/components/books/use-book-actions";
import { EmptyState, PageHeader, PageSkeleton, SubjectBadge, subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/fields";
import { Menu } from "@/components/ui/menu";
import { ProgressBar } from "@/components/ui/progress";
import { titlesOf } from "@/lib/titles";
import { useBooks, useChapters, useSubjectMap } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { bookHref, readerHref } from "@/lib/links";
import { bookReading } from "@/lib/stats";
import { matches } from "@/lib/text";

const byRecent = (a: { lastOpenedAt?: number }, b: { lastOpenedAt?: number }) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0);
const when = (time: number) => new Date(time).toLocaleString(dateLocale(), { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const openLibrary = <Button asChild><Link href="/library">{tr("Open library")}</Link></Button>;

export function ContinueView() {
  const books = useBooks();
  const chapters = useChapters();
  const subjects = useSubjectMap();
  if (!books || !chapters) return <PageSkeleton />;
  const open = books.filter((b) => b.lastOpenedAt && bookReading(b) < 100).sort(byRecent);
  return (
    <>
      <PageHeader title={tr("Continue Reading")} subtitle={tr("Each book reopens on the page where you stopped.")} />
      {!open.length && <EmptyState icon={BookOpen} title={tr("No book in progress")} body={tr("Open any textbook and it will be waiting here.")}>{openLibrary}</EmptyState>}
      <ul className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {open.map((b) => {
          const chapter = chapters.find((c) => c.bookId === b.id && b.lastPage >= c.startPage && b.lastPage <= c.endPage);
          return <li key={b.id} style={subjectStyle(b.color ?? subjects.get(b.subjectId)?.color)} className="card flex gap-5 p-5"><BookCover book={b} subject={subjects.get(b.subjectId)} className="w-28 shrink-0" /><div className="flex min-w-0 flex-1 flex-col"><h2 className="text-xl font-bold">{nameOf(b)}</h2>{chapter && <Text as="p" className="text-ink-soft">{chapter.title}</Text>}<p className="mt-1 text-sm text-ink-soft">{tr("PDF page {0} of {1}", b.lastPage, b.totalPages)}</p><div className="mt-auto space-y-3 pt-4"><ProgressBar label={tr("{0} progress", nameOf(b))} value={bookReading(b)} /><div className="flex flex-wrap gap-2"><Button variant="sub" asChild><Link href={readerHref(b.id, b.lastPage)}><BookOpen /> {tr("Continue on page {0}", b.lastPage)}</Link></Button><Button variant="ghost" asChild><Link href={bookHref(b.id)}>{tr("Book page")}</Link></Button></div></div></div></li>;
        })}
      </ul>
    </>
  );
}

export function RecentView() {
  const books = useBooks();
  const papers = useBooks("paper");
  const subjects = useSubjectMap();
  if (!books || !papers) return <PageSkeleton />;
  const recent = [...books, ...papers].filter((b) => b.lastOpenedAt).sort(byRecent);
  return (
    <>
      <PageHeader title={tr("Recently Opened")} />
      {recent.length ? <ol className="card divide-y">{recent.map((b) => <li key={b.id}><Link href={readerHref(b.id, b.lastPage)} style={subjectStyle(b.color ?? subjects.get(b.subjectId)?.color)} className="flex items-center gap-4 p-4 hover:bg-muted/50"><BookCover book={b} subject={subjects.get(b.subjectId)} className="w-12 shrink-0" /><span className="min-w-0 flex-1"><span className="block truncate font-bold">{nameOf(b)}</span><span className="text-sm text-ink-soft">{tr("PDF page {0}, {1}% read", b.lastPage, bookReading(b))}</span></span><time className="text-sm text-ink-soft" dateTime={new Date(b.lastOpenedAt!).toISOString()}>{when(b.lastOpenedAt!)}</time></Link></li>)}</ol> : <EmptyState icon={History} title={tr("Nothing opened yet")} body={tr("Books and past papers you open are listed here, newest first.")}>{openLibrary}</EmptyState>}
    </>
  );
}

export function BookmarksView() {
  const books = useLiveQuery(() => db.books.toArray(), []);
  const chapters = useChapters();
  const subjects = useSubjectMap();
  const pages = useLiveQuery(() => db.bookmarks.toArray(), []);
  const [query, setQuery] = useState("");
  if (!books || !pages || !chapters) return <PageSkeleton />;
  const rows = [
    ...pages.map((b) => ({ id: b.id, bookId: b.bookId, page: b.page, label: tr(b.label), remove: () => { void db.bookmarks.delete(b.id); toast.success(tr("Bookmark removed"), { action: { label: tr("Undo"), onClick: () => void db.bookmarks.put(b) } }); } })),
    ...chapters.filter((c) => c.bookmarked).map((c) => ({ id: c.id, bookId: c.bookId, page: c.startPage, label: c.title, remove: () => void db.chapters.update(c.id, { bookmarked: false }) })),
  ].sort((a, b) => a.page - b.page);
  const groups = books.map((book) => ({ book, rows: rows.filter((r) => r.bookId === book.id && matches(query, r.label, ...titlesOf(book))) })).filter((g) => g.rows.length || (g.book.bookmarked && matches(query, ...titlesOf(g.book))));
  return (
    <>
      <PageHeader title={tr("Bookmarks")} subtitle={tr("Saved pages, chapters and books.")} />
      {(rows.length > 0 || groups.length > 0) && <Input type="search" dir="auto" aria-label={tr("Search bookmarks")} placeholder={tr("Search bookmarks")} className="mb-5 max-w-md" value={query} onChange={(e) => setQuery(e.target.value)} />}
      {!groups.length && <EmptyState icon={Bookmark} title={query ? tr("No bookmarks match") : tr("No bookmarks yet")} body={tr("Press B while reading, or use the bookmark button on a book or chapter.")} />}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {groups.map(({ book, rows: own }) => <section key={book.id} style={subjectStyle(book.color ?? subjects.get(book.subjectId)?.color)} className="card overflow-hidden"><header className="flex items-center gap-3 border-b bg-sub-soft p-3.5"><SubjectBadge subject={subjects.get(book.subjectId)} className="bg-surface" /><Link href={bookHref(book.id)} className="min-w-0 flex-1 truncate text-lg font-bold hover:underline">{nameOf(book)}</Link>{book.bookmarked && <Bookmark className="size-5 fill-current text-sub-text" aria-label={tr("Book is bookmarked")} />}</header><ul className="divide-y">{own.map((r) => <li key={r.id} className="flex items-center gap-1 pe-2 hover:bg-muted/50"><Link href={readerHref(book.id, r.page)} className="flex min-w-0 flex-1 items-center gap-4 py-2.5 ps-4"><span className="w-10 font-display text-lg font-bold tabular-nums text-sub-text">{r.page}</span><Text className="min-w-0 flex-1 truncate font-semibold">{tr(r.label)}</Text></Link><Button variant="ghost" size="icon-sm" aria-label={tr("Remove bookmark {0}", tr(r.label))} onClick={r.remove}><Trash2 /></Button></li>)}</ul></section>)}
      </div>
    </>
  );
}

export function PastPapersView() {
  const papers = useBooks("paper");
  const subjects = useSubjectMap();
  const actions = useBookActions();
  if (!papers) return <PageSkeleton />;
  const add = <Button onClick={() => openBookEditor({ type: "add", kind: "paper" })}><Plus /> {tr("Add past paper")}</Button>;
  return (
    <>
      <PageHeader title={tr("Past Papers")} subtitle={tr("Your own collection of board papers, with the same reader and highlights as your books.")}>{papers.length > 0 && add}</PageHeader>
      {!papers.length && <EmptyState icon={FileText} title={tr("No past papers yet")} body={tr("Add a paper as a PDF, choose its subject and year, and practise with the focus timer.")}>{add}</EmptyState>}
      <div className="space-y-6">
        {[...subjects.values()].map((s) => {
          const own = papers.filter((p) => p.subjectId === s.id).sort((a, b) => b.session.localeCompare(a.session));
          if (!own.length) return null;
          return <section key={s.id} style={subjectStyle(s.color)}><h2 className="mb-3 text-lg font-bold">{nameOf(s)}</h2><ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{own.map((p) => <li key={p.id} className="card flex gap-4 p-4"><BookCover book={p} subject={s} className="w-16 shrink-0" /><div className="flex min-w-0 flex-1 flex-col"><Text className="font-bold">{p.title}</Text><span className="text-sm text-ink-soft">{tr("{0}, {1} pages", p.session || tr("Year not set"), p.totalPages)}</span><div className="mt-auto flex gap-2 pt-3"><Button size="sm" variant="sub" asChild><Link href={readerHref(p.id, p.lastPage)}>{tr("Open paper")}</Link></Button><Menu trigger={<Button size="sm" variant="ghost">{tr("More")}</Button>} actions={actions(p).slice(1)} /></div></div></li>)}</ul></section>;
        })}
      </div>
      <BookEditor />
    </>
  );
}
