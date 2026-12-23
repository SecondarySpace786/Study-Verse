"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, Bookmark, BookOpen, Brain, ExternalLink, FileText, FileUp, Library, MoreVertical, NotebookPen, Pencil, Plus, Star, Target } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { nameOf, otherNameOf, tr } from "@/lib/i18n";
import { BookEditor } from "@/components/books/book-editor";
import { ChapterEditor, openChapterEditor } from "@/components/books/chapter-editor";
import { ChapterList } from "@/components/books/chapters-view";
import { BookCover } from "@/components/books/cover";
import { openBookEditor, useBookActions } from "@/components/books/use-book-actions";
import { QuestionEditor } from "@/components/exercises/question-editor";
import { QuestionImport } from "@/components/exercises/question-import";
import { answerOf } from "@/components/exercises/question-card";
import { QuestionList } from "@/components/exercises/question-list";
import { StudyKit } from "@/components/kit/study-kit";
import { SurahReader } from "@/components/kit/surah-reader";
import { EmptyState, PageSkeleton, StatusDot, subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Menu } from "@/components/ui/menu";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { MORE_SOURCES } from "@/data/kits";
import { useBook, useChapters, useStudyData, useSubjectMap } from "@/hooks/use-data";
import { formatDay, formatDuration } from "@/lib/format";
import { db } from "@/lib/db";
import { bookHref, chapterHref, exerciseHref, readerHref, testHref } from "@/lib/links";
import { bookReading, subjectStats, weakChapters } from "@/lib/stats";
import { summarize } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { useUi } from "@/stores/ui";
import type { Book, Chapter, Question } from "@/types";

const TABS = [
  ["overview", "Overview"], ["read", "Complete Book"], ["chapters", "Chapters"], ["exercises", "Exercises"], ["solved", "Solved Exercises"], ["mcqs", "MCQs"], ["short", "Short Questions"], ["long", "Long Questions"],
  ["important", "Important Questions"], ["notes", "Personal Notes"], ["bookmarks", "Bookmarks"], ["tests", "Chapter Tests"], ["papers", "Past Papers"], ["revision", "Revision"], ["kit", "Study kit"],
] as const;
type Tab = (typeof TABS)[number][0] | "surahs";

export function BookView() {
  const params = useSearchParams();
  const subjectId = params.get("subject");
  const fallback = useLiveQuery(async () => (subjectId ? ((await db.books.where({ subjectId }).filter((b) => b.kind === "textbook").first())?.id ?? null) : null), [subjectId]);
  const id = params.get("id") ?? fallback;
  const book = useBook(id ?? undefined);
  if (book === undefined || (subjectId && fallback === undefined)) return <PageSkeleton />;
  if (!book) return <EmptyState icon={Library} title={tr("This book is not in your library")} body={tr("It may have been deleted.")}><Button asChild><Link href="/library">{tr("Open library")}</Link></Button></EmptyState>;
  return <BookPage key={book.id} book={book} tab={(params.get("tab") as Tab | null) ?? "overview"} />;
}

function BookPage({ book, tab }: { book: Book; tab: Tab }) {
  const router = useRouter();
  const subject = useSubjectMap().get(book.subjectId);
  const chapters = useChapters(book.id) ?? [];
  const actions = useBookActions();
  const activeTab = useRef<HTMLButtonElement>(null);
  const progress = bookReading(book);
  const ready = book.totalPages > 0;
  const tabs: (readonly [Tab, string])[] = book.subjectId === "tar" ? [TABS[0], ["surahs", "Verses and Translation"], ...TABS.slice(1)] : [...TABS];
  useEffect(() => {
    activeTab.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [tab]);
  const select = (next: Tab) => router.replace(bookHref(book.id, next), { scroll: false });

  return (
    <div style={subjectStyle(book.color ?? subject?.color)}>
      <Link href="/library" className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4 rtl:rotate-180" /> {tr("My Library")}</Link>
      <header className="relative overflow-hidden rounded-[1.75rem] bg-sub text-white">
        <div className="absolute inset-0 bg-[linear-gradient(100deg,rgb(10_12_34/0.62),rgb(10_12_34/0.3))]" aria-hidden />
        <div className="relative flex flex-col gap-6 p-5 sm:flex-row sm:p-8">
          <BookCover book={book} subject={subject} className="w-36 shrink-0 self-center shadow-2xl sm:w-48" />
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1"><h1 className="text-3xl font-extrabold leading-tight sm:text-[2.6rem]">{nameOf(book)}</h1><p dir="rtl" lang="ur" className="urdu w-fit text-xl text-white/90 sm:text-2xl">{otherNameOf(book)}</p></div>
              <Menu trigger={<button type="button" aria-label={tr("Book actions")} className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15 hover:bg-white/25"><MoreVertical className="size-5" /></button>} actions={actions(book).filter((a) => a.label !== tr("Book page"))} />
            </div>
            {book.description && <p className="mt-2 max-w-2xl leading-relaxed text-white/85">{tr(book.description)}</p>}
            <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-2 text-sm">
              {[[tr("Class"), tr(book.klass)], [tr("Board"), tr(book.board)], [tr("Session"), tr(book.session)], [tr("Chapters"), chapters.length || tr("Not added")], [tr("Pages"), book.totalPages || tr("No PDF")], [tr("Done"), tr("{0} chapters", chapters.filter((c) => c.completedAt).length)]].map(([name, value]) => value ? <div key={name}><dt className="text-white/70">{name}</dt><dd className="font-semibold"><bdi>{value}</bdi></dd></div> : null)}
            </dl>
            <div className="mt-auto flex flex-wrap items-center gap-3 pt-6">
              {ready ? <Button size="lg" className="bg-white text-[#191b38] hover:bg-white/90" asChild><Link href={readerHref(book.id, book.lastPage)}><BookOpen /> {tr(book.lastOpenedAt ? "Continue Reading" : "Start Studying")}</Link></Button> : <Button size="lg" className="bg-white text-[#191b38] hover:bg-white/90" onClick={() => openBookEditor({ type: "replace", book })}><FileUp /> {tr("Upload PDF")}</Button>}
              <div className="min-w-44 flex-1 sm:max-w-72"><div className="mb-1 flex justify-between text-sm font-semibold"><span>{tr("Reading progress")}</span><span className="tabular-nums">{progress}%</span></div><ProgressBar label={tr("Reading progress")} value={progress} className="bg-white/25 [&>div]:bg-white" /></div>
            </div>
          </div>
        </div>
      </header>

      <div role="tablist" aria-label={tr("Book sections")} className="scroll-none sticky top-16 z-10 -mx-4 my-5 flex gap-1 overflow-x-auto border-b bg-bg px-4 sm:mx-0 sm:px-0">
        {tabs.map(([id, label]) => <button key={id} ref={tab === id ? activeTab : undefined} type="button" role="tab" aria-selected={tab === id} onClick={() => select(id)} className={cn("shrink-0 whitespace-nowrap border-b-[3px] border-transparent px-3 py-3 text-sm font-semibold text-ink-soft transition hover:text-ink", tab === id && "border-sub text-sub-text")}>{tr(label)}</button>)}
      </div>
      <div role="tabpanel"><TabContent book={book} tab={tab} chapters={chapters} /></div>
      <BookEditor />
      <ChapterEditor />
      <QuestionEditor />
      <QuestionImport />
    </div>
  );
}

const QUESTION_TABS: Partial<Record<Tab, (q: Question) => boolean>> = {
  mcqs: (q) => q.type === "mcq", short: (q) => q.type === "short", long: (q) => q.type === "long", important: (q) => q.important, solved: (q) => !!answerOf(q),
};
const QUESTION_EMPTY: Partial<Record<Tab, { title: string; body: string }>> = {
  solved: { title: "No solved questions yet", body: "Write or capture an answer and the question moves here." },
  important: { title: "No starred questions", body: "Star a question to keep it here for exam week." },
};

function TabContent({ book, tab, chapters }: { book: Book; tab: Tab; chapters: Chapter[] }) {
  const only = useSearchParams().get("chapter") ?? undefined;
  const scope = QUESTION_TABS[tab];
  if (scope) return <QuestionList key={`${tab}-${only}`} scopeKey={`${tab}-${only}`} scope={(q) => scope(q) && (!only || q.chapterId === only)} subjectId={book.subjectId} newType={tab === "mcqs" ? "mcq" : tab === "long" ? "long" : "short"} empty={QUESTION_EMPTY[tab]} />;
  if (tab === "read") return <CompleteBook book={book} />;
  if (tab === "chapters") return <div className="card overflow-hidden"><header className="flex items-center justify-between border-b p-4"><h2 className="text-lg font-bold">{tr("{0} chapters", chapters.length)}</h2>{book.totalPages > 0 && <Button size="sm" variant="tint" onClick={() => openChapterEditor(book, Date.now())}><Plus /> {tr("Add chapter")}</Button>}</header><ChapterList book={book} /></div>;
  if (tab === "exercises") return <ExerciseTab chapters={chapters} />;
  if (tab === "notes") return <NotesTab book={book} />;
  if (tab === "bookmarks") return <BookmarksTab book={book} chapters={chapters} />;
  if (tab === "tests") return <TestsTab book={book} chapters={chapters} />;
  if (tab === "papers") return <PapersTab subjectId={book.subjectId} />;
  if (tab === "revision") return <RevisionTab chapters={chapters} />;
  if (tab === "kit") return <StudyKit subjectId={book.subjectId} />;
  if (tab === "surahs") return <SurahReader />;
  return <Overview book={book} />;
}

function Overview({ book }: { book: Book }) {
  const data = useStudyData();
  const more = MORE_SOURCES[book.subjectId] ?? [];
  if (!data) return <div className="skeleton h-64" />;
  const stats = subjectStats(data).find((s) => s.subject.id === book.subjectId);
  const weak = weakChapters(data).filter((w) => w.chapter.bookId === book.id).slice(0, 4);
  const next = data.chapters.find((c) => c.bookId === book.id && !c.completedAt);
  const facts = [[tr("Author"), book.author], [tr("Edition"), tr(book.edition)], [tr("Medium"), tr(book.medium)], [tr("Category"), book.category]].filter(([, v]) => v);
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
      <section className="card flex items-center gap-6 p-5 lg:col-span-2">
        <Ring value={stats?.preparation ?? 0} label={tr("Subject preparation")} size={124} stroke={12} className="text-sub-text"><span className="font-display text-2xl font-extrabold tabular-nums">{stats?.preparation ?? 0}%</span></Ring>
        <dl className="grid flex-1 grid-cols-2 gap-4 sm:grid-cols-3">
          {[[tr("Chapters done"), tr("{0} of {1}", stats?.completed ?? 0, stats?.chapters ?? 0)], [tr("Exercises done"), tr("{0} of {1}", stats?.exercisesDone ?? 0, stats?.exercises ?? 0)], [tr("Time studied"), formatDuration(stats?.seconds ?? 0)], [tr("Average test score"), stats?.averageScore == null ? tr("No tests yet") : `${stats.averageScore}%`], [tr("Pages read"), tr("{0} of {1}", book.readPages.length, book.totalPages)]].map(([k, v]) => <div key={k}><dt className="text-sm text-ink-soft">{k}</dt><dd className="font-bold">{v}</dd></div>)}
        </dl>
      </section>
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-bold">{tr("Next chapter")}</h2>
        {next ? <><Text as="p" className="text-lg font-semibold">{next.title}</Text><p className="mb-4 text-sm text-ink-soft">{tr("Starts on PDF page {0}", next.startPage)}</p><Button variant="sub" asChild><Link href={chapterHref(next)}><BookOpen /> {tr("Read chapter")}</Link></Button></> : <p className="text-ink-soft">{book.totalPages ? tr("Every chapter is finished. Time to revise.") : tr("Upload the PDF to add chapters.")}</p>}
      </section>
      <section className="card p-5 lg:col-span-2">
        <h2 className="mb-2 text-lg font-bold">{tr("Needs attention")}</h2>
        {weak.length ? <ul className="divide-y">{weak.map(({ chapter }) => <li key={chapter.id}><Link href={chapterHref(chapter)} className="flex items-center justify-between gap-3 py-2.5"><Text className="min-w-0 truncate font-semibold">{chapter.title}</Text><StatusDot status={chapter.status} /></Link></li>)}</ul> : <p className="text-ink-soft">{tr("Nothing here. Chapters appear when a test score is low, a revision is late, or you mark them difficult.")}</p>}
      </section>
      <section className="card p-5">
        <h2 className="mb-3 text-lg font-bold">{tr("About this copy")}</h2>
        <dl className="space-y-2 text-sm">{facts.map(([k, v]) => <div key={k}><dt className="text-ink-soft">{k}</dt><dd className="font-semibold"><bdi>{v}</bdi></dd></div>)}</dl>
        {book.sourceNote && <p className="mt-3 rounded-xl bg-gold/15 p-3 text-sm leading-relaxed">{tr(book.sourceNote)}</p>}
        <ul className="mt-3 space-y-1.5 text-sm font-semibold">
          {[...(book.sourceUrl ? [{ label: book.sourceName ?? tr("Source"), url: book.sourceUrl }] : []), ...more].map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-accent-text hover:underline"><ExternalLink className="size-4" /> {tr(s.label)}</a></li>)}
        </ul>
      </section>
    </div>
  );
}

function CompleteBook({ book }: { book: Book }) {
  if (!book.totalPages) return <EmptyState icon={FileUp} title={tr("PDF not added yet")} body={tr("Upload your copy of this textbook to read it here.")}><Button variant="sub" onClick={() => openBookEditor({ type: "replace", book })}><FileUp /> {tr("Upload PDF")}</Button></EmptyState>;
  return (
    <div className="card grid grid-cols-1 items-center gap-6 p-6 sm:grid-cols-[1fr_auto]">
      <div><h2 className="text-2xl font-bold">{tr("{0} pages", book.totalPages)}</h2><p className="mt-1 max-w-lg text-ink-soft">{tr("You stopped on PDF page {0}. Highlights, drawings and bookmarks stay in the reader.", book.lastPage)}</p></div>
      <div className="flex flex-wrap gap-2"><Button variant="sub" size="lg" asChild><Link href={readerHref(book.id, book.lastPage)}><BookOpen /> {tr("Open page {0}", book.lastPage)}</Link></Button><Button variant="outline" size="lg" asChild><Link href={readerHref(book.id, 1)}>{tr("Start from the cover")}</Link></Button></div>
    </div>
  );
}

function ExerciseTab({ chapters }: { chapters: Chapter[] }) {
  const own = chapters.filter((c) => c.exerciseStart);
  if (!own.length) return <EmptyState icon={Pencil} title={tr("No exercise pages set")} body={tr("Edit a chapter and add its exercise pages.")} />;
  return <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">{own.map((c) => <li key={c.id}><Link href={exerciseHref(c.id)} className="card flex h-full items-center gap-4 p-4 transition hover:shadow-lift"><span className="min-w-0 flex-1"><Text className="block font-semibold">{c.title}</Text><span className="text-sm text-ink-soft">{tr("PDF page {0}", c.exerciseStart)}</span></span><span className={cn("text-sm font-semibold", c.exerciseDone ? "text-good" : "text-ink-soft")}>{c.exerciseDone ? tr("Done") : tr("Pending")}</span></Link></li>)}</ul>;
}

function NotesTab({ book }: { book: Book }) {
  const notes = useLiveQuery(async () => (await db.notes.where({ subjectId: book.subjectId }).filter((n) => !n.deletedAt).sortBy("updatedAt")).reverse(), [book.subjectId]);
  const setQuickNote = useUi((s) => s.setQuickNote);
  const add = <Button variant="sub" onClick={() => setQuickNote({ subjectId: book.subjectId, bookId: book.id })}><NotebookPen /> {tr("New note")}</Button>;
  if (!notes?.length) return <EmptyState icon={NotebookPen} title={tr("No notes for this subject")} body={tr("Write a note here, or while reading.")}>{add}</EmptyState>;
  return <><div className="mb-4">{add}</div><ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">{notes.map((n) => <li key={n.id}><Link href={`/notes?id=${n.id}`} className="card block h-full p-4 transition hover:shadow-lift"><Text className="block font-bold">{n.title || tr("Untitled note")}</Text><Text as="p" className="mt-1 line-clamp-4 text-sm text-ink-soft">{n.text || tr("No text")}</Text></Link></li>)}</ul></>;
}

function BookmarksTab({ book, chapters }: { book: Book; chapters: Chapter[] }) {
  const pages = useLiveQuery(() => db.bookmarks.where({ bookId: book.id }).sortBy("page"), [book.id]) ?? [];
  const rows = [...chapters.filter((c) => c.bookmarked).map((c) => ({ id: c.id, label: c.title, page: c.startPage })), ...pages];
  if (!rows.length) return <EmptyState icon={Bookmark} title={tr("No bookmarks")} body={tr("Press B in the reader to bookmark a page.")} />;
  return <ul className="card divide-y">{rows.map((r) => <li key={r.id}><Link href={readerHref(book.id, r.page)} className="flex items-center gap-4 px-5 py-3 hover:bg-muted/50"><Bookmark className="size-4 fill-current text-sub-text" /><Text className="min-w-0 flex-1 truncate font-semibold">{tr(r.label)}</Text><span className="text-sm tabular-nums text-ink-soft">{tr("Page {0}", r.page)}</span></Link></li>)}</ul>;
}

function TestsTab({ book, chapters }: { book: Book; chapters: Chapter[] }) {
  const tests = useLiveQuery(async () => (await db.tests.orderBy("startedAt").reverse().toArray()).filter((r) => r.finishedAt && r.config.subjectIds.includes(book.subjectId)), [book.subjectId]) ?? [];
  const counts = useLiveQuery(async () => {
    const result: Record<string, number> = {};
    await db.questions.where({ subjectId: book.subjectId }).each((q) => { if (q.chapterId) result[q.chapterId] = (result[q.chapterId] ?? 0) + 1; });
    return result;
  }, [book.subjectId]);
  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_20rem]">
      <section className="card divide-y">
        <header className="flex items-center justify-between p-4"><h2 className="text-lg font-bold">{tr("Test one chapter")}</h2><Button size="sm" variant="sub" asChild><Link href={testHref({ subject: book.subjectId })}><Target /> {tr("Whole book")}</Link></Button></header>
        {chapters.map((c) => <div key={c.id} className="flex items-center gap-3 px-4 py-2.5"><Text className="min-w-0 flex-1 font-semibold">{c.title}</Text><span className="text-sm text-ink-soft">{tr("{0} questions", counts?.[c.id] ?? 0)}</span>{counts?.[c.id] ? <Button size="sm" variant="tint" asChild><Link href={testHref({ subject: book.subjectId, chapter: c.id })}>{tr("Start test")}</Link></Button> : <Button size="sm" variant="outline" asChild><Link href={exerciseHref(c.id)}>{tr("Add questions")}</Link></Button>}</div>)}
        {!chapters.length && <p className="p-5 text-ink-soft">{tr("Add chapters first.")}</p>}
      </section>
      <section className="card p-4"><h2 className="mb-2 text-lg font-bold">{tr("Recent results")}</h2>{tests.length ? <ul className="divide-y">{tests.slice(0, 8).map((r) => <li key={r.id}><Link href={`/results/view?id=${r.id}`} className="flex justify-between gap-3 py-2.5 text-sm"><Text className="truncate font-semibold">{r.config.title}</Text><span className="font-bold tabular-nums">{summarize(r).percent}%</span></Link></li>)}</ul> : <p className="text-sm text-ink-soft">{tr("No tests taken yet.")}</p>}</section>
    </div>
  );
}

function PapersTab({ subjectId }: { subjectId: string }) {
  const papers = useLiveQuery(() => db.books.where({ subjectId }).filter((b) => b.kind === "paper").toArray(), [subjectId]);
  const add = <Button variant="sub" onClick={() => openBookEditor({ type: "add", kind: "paper", subjectId })}><Plus /> {tr("Add past paper")}</Button>;
  if (!papers?.length) return <EmptyState icon={FileText} title={tr("No past papers yet")} body={tr("Add a board paper as a PDF to practise with it.")}>{add}</EmptyState>;
  return <><div className="mb-4">{add}</div><ul className="card divide-y">{papers.map((p) => <li key={p.id}><Link href={readerHref(p.id, p.lastPage)} className="flex items-center gap-4 px-5 py-3 hover:bg-muted/50"><FileText className="size-4 text-sub-text" /><Text className="flex-1 font-semibold">{p.title}</Text><span className="text-sm text-ink-soft">{p.session}</span></Link></li>)}</ul></>;
}

function RevisionTab({ chapters }: { chapters: Chapter[] }) {
  const due = chapters.filter((c) => c.nextRevision).sort((a, b) => a.nextRevision!.localeCompare(b.nextRevision!));
  if (!due.length) return <EmptyState icon={Brain} title={tr("Nothing scheduled")} body={tr("Complete a chapter and its first revision is set for the next day.")} />;
  return <><ul className="card mb-4 divide-y">{due.map((c) => <li key={c.id} className="flex items-center gap-4 px-5 py-3"><Text className="min-w-0 flex-1 font-semibold">{c.title}</Text><StatusDot status={c.status} /><span className="text-sm text-ink-soft">{formatDay(c.nextRevision!)}</span></li>)}</ul><Button variant="sub" asChild><Link href="/revision"><Star /> {tr("Open Revision Center")}</Link></Button></>;
}
