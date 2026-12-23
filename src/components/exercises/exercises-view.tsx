"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Circle, ListPlus, SquarePen, Target } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { nameOf, tr } from "@/lib/i18n";
import { QuestionEditor } from "@/components/exercises/question-editor";
import { openQuestionImport, QuestionImport } from "@/components/exercises/question-import";
import { QuestionList } from "@/components/exercises/question-list";
import { PageImage } from "@/components/reader/page-image";
import { EmptyState, PageHeader, PageSkeleton, subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { useBook, useStudyData, useSubjectMap } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { exerciseHref, readerHref, testHref } from "@/lib/links";
import { activeChapters } from "@/lib/stats";
import { cn, percent } from "@/lib/utils";
import { setStudyContext } from "@/services/study-time";
import type { Chapter } from "@/types";

const toggleDone = (chapter: Chapter) => void db.chapters.update(chapter.id, { exerciseDone: !chapter.exerciseDone });

export function ExercisesView() {
  const id = useSearchParams().get("chapter");
  const chapter = useLiveQuery(async () => (id ? ((await db.chapters.get(id)) ?? null) : null), [id]);
  if (id && chapter === undefined) return <PageSkeleton />;
  return (
    <>
      {id && chapter ? <Workspace key={chapter.id} chapter={chapter} /> : <Overview />}
      <QuestionEditor />
      <QuestionImport />
    </>
  );
}

function Overview() {
  const data = useStudyData();
  const counts = useLiveQuery(async () => {
    const result: Record<string, number> = {};
    await db.questions.where("origin").equals("textbook").each((q) => { if (q.chapterId) result[q.chapterId] = (result[q.chapterId] ?? 0) + 1; });
    return result;
  }, []);
  const subjects = useSubjectMap();
  const [filter, setFilter] = useState<"all" | "pending" | "done">("all");
  if (!data) return <PageSkeleton />;
  const chapters = activeChapters(data).filter((c) => c.exerciseStart);
  const books = data.books.filter((b) => chapters.some((c) => c.bookId === b.id));
  return (
    <>
      <PageHeader title={tr("Exercises")} subtitle={tr("The original exercise of every chapter, with your answers beside it.")} />
      <div className="mb-5 flex gap-2">
        <Chip active={filter === "all"} onClick={() => setFilter("all")}>{tr("All")}</Chip>
        <Chip active={filter === "pending"} onClick={() => setFilter("pending")}>{tr("Pending")}</Chip>
        <Chip active={filter === "done"} onClick={() => setFilter("done")}>{tr("Completed")}</Chip>
      </div>
      {!books.length && <EmptyState icon={SquarePen} title={tr("No exercises yet")} body={tr("Set the exercise pages of a chapter and it appears here.")} />}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {books.map((book) => {
          const own = chapters.filter((c) => c.bookId === book.id);
          const done = own.filter((c) => c.exerciseDone).length;
          const shown = own.filter((c) => filter === "all" || c.exerciseDone === (filter === "done"));
          return (
            <section key={book.id} style={subjectStyle(book.color ?? subjects.get(book.subjectId)?.color)} className="card overflow-hidden">
              <header className="border-b bg-sub-soft p-4">
                <div className="mb-2 flex items-baseline justify-between gap-3"><h2 className="text-lg font-bold">{nameOf(book)}</h2><span className="shrink-0 text-sm font-semibold tabular-nums">{tr("{0} of {1}", done, own.length)}</span></div>
                <ProgressBar label={tr("{0} exercises done", nameOf(book))} value={percent(done, own.length)} />
              </header>
              <ul className="divide-y">
                {shown.map((c) => (
                  <li key={c.id} className="flex items-center gap-2 px-3 py-1.5 hover:bg-muted/50">
                    <button type="button" aria-label={tr("Exercise done: {0}", c.title)} aria-pressed={c.exerciseDone} onClick={() => toggleDone(c)} className={cn("grid size-9 shrink-0 place-items-center rounded-full", c.exerciseDone ? "text-good" : "text-ink-faint")}>{c.exerciseDone ? <CheckCircle2 className="size-5" /> : <Circle className="size-5" />}</button>
                    <Link href={exerciseHref(c.id)} className="flex min-w-0 flex-1 items-center gap-3 py-1.5"><span className="min-w-0 flex-1"><Text className="block truncate font-semibold">{c.title}</Text><span className="text-xs text-ink-soft">{tr("PDF page {0}{1}", c.exerciseStart, counts?.[c.id] ? tr(", {0} captured", counts[c.id]) : "")}</span></span><ChevronRight className="size-4 shrink-0 text-ink-faint rtl:rotate-180" /></Link>
                  </li>
                ))}
                {!shown.length && <li className="p-5 text-center text-sm text-ink-soft">{filter === "done" ? tr("None completed yet.") : tr("All done here.")}</li>}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

function Workspace({ chapter }: { chapter: Chapter }) {
  const book = useBook(chapter.bookId);
  const subject = useSubjectMap().get(chapter.subjectId);
  const start = chapter.exerciseStart ?? chapter.startPage;
  const end = chapter.exerciseEnd ?? chapter.endPage;
  const [page, setPage] = useState(start);
  useEffect(() => {
    setStudyContext({ kind: "exercise", subjectId: chapter.subjectId, bookId: chapter.bookId, chapterId: chapter.id });
    return () => setStudyContext(null);
  }, [chapter.id, chapter.bookId, chapter.subjectId]);
  if (!book) return <PageSkeleton />;
  return (
    <div style={subjectStyle(book.color ?? subject?.color)}>
      <Link href="/exercises" className="mb-3 inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4 rtl:rotate-180" /> {tr("All exercises")}</Link>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0"><p className="font-semibold text-sub-text">{nameOf(book)}</p><Text as="h1" className="text-3xl font-extrabold [&.urdu]:font-bold">{chapter.title}</Text></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" asChild><Link href={testHref({ subject: chapter.subjectId, chapter: chapter.id })}><Target /> {tr("Chapter test")}</Link></Button>
          <Button variant={chapter.exerciseDone ? "soft" : "sub"} onClick={() => toggleDone(chapter)}><CheckCircle2 /> {chapter.exerciseDone ? tr("Completed") : tr("Mark exercise done")}</Button>
        </div>
      </header>
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <section className="card p-3 xl:sticky xl:top-20">
          <div className="mb-3 flex items-center gap-1">
            <Button variant="ghost" size="icon-sm" aria-label={tr("Previous exercise page")} disabled={page <= start} onClick={() => setPage(page - 1)}><ChevronLeft /></Button>
            <span className="text-sm font-semibold tabular-nums">{tr("Page {0}", page)}</span>
            <Button variant="ghost" size="icon-sm" aria-label={tr("Next exercise page")} disabled={page >= end} onClick={() => setPage(page + 1)}><ChevronRight /></Button>
            <Button variant="tint" size="sm" className="ms-auto" onClick={() => openQuestionImport({ book, chapterId: chapter.id, page })}><ListPlus /> {tr("Capture questions")}</Button>
            <Button variant="ghost" size="icon-sm" aria-label={tr("Open in reader")} asChild><Link href={readerHref(book.id, page)}><BookOpen /></Link></Button>
          </div>
          <div className="scroll-thin max-h-[70dvh] overflow-y-auto"><PageImage book={book} page={page} /></div>
        </section>
        <section><h2 className="mb-3 text-xl font-bold">{tr("Questions and my answers")}</h2><QuestionList scopeKey={chapter.id} chapterId={chapter.id} subjectId={chapter.subjectId} empty={{ title: tr("No questions captured"), body: tr("Read them from the page beside this, or add them one by one.") }} /></section>
      </div>
    </div>
  );
}
