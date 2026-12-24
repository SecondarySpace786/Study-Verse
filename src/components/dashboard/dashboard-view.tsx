"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { BookCheck, BookOpen, Brain, CalendarDays, CalendarPlus, Clock3, FileQuestion, Flame, Hourglass, Layers, Library, ListTree, NotebookPen, Plus, SquarePen, Star, Target, Timer, Upload, type LucideIcon } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { ReactNode } from "react";
import { dateLocale, nameOf, tr } from "@/lib/i18n";
import { BookCover } from "@/components/books/cover";
import { BookEditor } from "@/components/books/book-editor";
import { openBookEditor } from "@/components/books/use-book-actions";
import { Hero } from "@/components/dashboard/hero";
import { Panel } from "@/components/dashboard/panel";
import { EmptyState, PageSkeleton, SubjectBadge, subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { useDisplayLabel, useStudyData, useSubjectMap } from "@/hooks/use-data";
import { addDays, dayKey, dayRange, daysBetween } from "@/lib/dates";
import { formatDay, formatDuration } from "@/lib/format";
import { db } from "@/lib/db";
import { bookHref, chapterHref, readerHref } from "@/lib/links";
import { toPrinted } from "@/lib/pages";
import { activeChapters, bookReading, isChapterDone, overallPreparation, studyStreak, subjectStats, totalSeconds } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { toggleTask } from "@/services/chapters";
import { useUi } from "@/stores/ui";

const AreaTrend = dynamic(() => import("@/components/analytics/charts").then((m) => m.AreaTrend), { ssr: false, loading: () => <div className="skeleton h-56" /> });

function Stat({ icon: Icon, label, value, href }: { icon: LucideIcon; label: string; value: ReactNode; href: string }) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-3 bg-surface p-4 transition-colors hover:bg-muted/60 sm:p-5">
      <Icon className="size-5 shrink-0 text-accent-text" aria-hidden />
      <span className="min-w-0">
        <span className="block truncate font-display text-2xl font-extrabold leading-tight tabular-nums">{value}</span>
        <span className="block text-sm leading-snug text-ink-soft">{tr(label)}</span>
      </span>
    </Link>
  );
}

function useAgenda() {
  return useLiveQuery(async () => {
    const today = dayKey();
    const [tasks, exams, notes, important, due] = await Promise.all([
      db.tasks.where({ day: today }).sortBy("start"),
      db.exams.where("day").aboveOrEqual(today).sortBy("day"),
      db.notes.orderBy("updatedAt").reverse().filter((n) => !n.deletedAt).limit(4).toArray(),
      db.questions.filter((q) => q.important && !q.learned).limit(4).toArray(),
      db.chapters.where("nextRevision").belowOrEqual(addDays(today, 2)).sortBy("nextRevision"),
    ]);
    return { tasks, exams, notes, important, due };
  }, []);
}

export function DashboardView() {
  const data = useStudyData();
  const agenda = useAgenda();
  const subjects = useSubjectMap();
  const setQuickNote = useUi((s) => s.setQuickNote);
  const label = useDisplayLabel();
  if (!data || !agenda) return <PageSkeleton />;

  const today = dayKey();
  const books = data.books.filter((b) => b.kind === "textbook" && !b.archived);
  const bookMap = new Map(books.map((b) => [b.id, b]));
  const chapters = activeChapters(data);
  const completed = chapters.filter(isChapterDone).length;
  const todaySeconds = totalSeconds(data.sessions.filter((s) => s.day === today));
  const preparation = overallPreparation(data);
  const recent = books.filter((b) => b.lastOpenedAt).sort((a, b) => b.lastOpenedAt! - a.lastOpenedAt!);
  const last = recent[0];
  const lastChapter = last && chapters.find((c) => c.bookId === last.id && last.lastPage >= c.startPage && last.lastPage <= c.endPage);
  const pendingExercises = chapters.filter((c) => c.exerciseStart && !c.exerciseDone && c.status !== "not-started").slice(0, 4);
  const week = dayRange(addDays(today, -6), today).map((day) => ({ label: formatDay(day, { weekday: "short" }), value: Math.round(totalSeconds(data.sessions.filter((s) => s.day === day)) / 60) }));
  const stats = subjectStats(data);
  const nameOfBook = (id: string) => {
    const book = bookMap.get(id);
    return book ? nameOf(book) : "";
  };
  const nameOfSubject = (id: string) => {
    const subject = subjects.get(id);
    return subject ? nameOf(subject) : "";
  };

  return (
    <div className="space-y-6">
      <Hero books={books} subjects={subjects} todaySeconds={todaySeconds} />

      <section aria-label={tr("Statistics")} className="card grid grid-cols-2 gap-px overflow-hidden bg-line md:grid-cols-4">
        <Stat icon={Library} label={tr("Total books")} value={books.length} href="/library" />
        <Stat icon={ListTree} label={tr("Total chapters")} value={chapters.length} href="/chapters" />
        <Stat icon={BookCheck} label={tr("Completed chapters")} value={completed} href="/progress" />
        <Stat icon={Hourglass} label={tr("Remaining chapters")} value={chapters.length - completed} href="/chapters" />
        <Stat icon={Clock3} label={tr("Total study time")} value={formatDuration(totalSeconds(data.sessions))} href="/analytics" />
        <Stat icon={Timer} label={tr("Studied today")} value={formatDuration(todaySeconds)} href="/focus" />
        <Stat icon={Target} label={tr("Preparation")} value={`${preparation}%`} href="/progress" />
        <Stat icon={Flame} label={tr("Study streak")} value={studyStreak(data.sessions)} href="/analytics" />
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <Panel title={tr("Continue Reading")} href="/continue" className="xl:col-span-2">
          {last ? (
            <div style={subjectStyle(last.color ?? subjects.get(last.subjectId)?.color)} className="flex gap-4 sm:gap-6">
              <BookCover book={last} subject={subjects.get(last.subjectId)} className="w-24 shrink-0 sm:w-32" />
              <div className="flex min-w-0 flex-1 flex-col">
                <h3 className="text-xl font-bold leading-tight sm:text-2xl"><bdi>{nameOf(last)}</bdi></h3>
                {lastChapter && <Text as="p" className="mt-1 text-ink-soft">{lastChapter.title}</Text>}
                <p className="mt-1 text-sm text-ink-soft">{tr("Page {0} of the book, PDF page {1}", toPrinted(last, last.lastPage) ?? last.lastPage, last.lastPage)}</p>
                <div className="mt-auto space-y-3 pt-4">
                  <ProgressBar value={bookReading(last)} label={tr("Reading progress")} />
                  <Button variant="sub" asChild><Link href={readerHref(last.id, last.lastPage)}><BookOpen /> {tr("Continue Reading")}</Link></Button>
                </div>
              </div>
            </div>
          ) : (
            <EmptyState compact icon={BookOpen} title={tr("Pick a book to begin")} body={tr("The page you stop on is remembered, and it will be waiting here.")}><Button asChild><Link href="/library">{tr("Open library")}</Link></Button></EmptyState>
          )}
        </Panel>

        <Panel title={tr("Quick actions")}>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: tr("New note"), icon: NotebookPen, onClick: () => setQuickNote({}) },
              { label: tr("Add book"), icon: Upload, onClick: () => openBookEditor({ type: "add", kind: "textbook" }) },
              { label: tr("Start a test"), icon: FileQuestion, href: "/quizzes?new=1" },
              { label: tr("Start focus"), icon: Timer, href: "/focus" },
              { label: tr("Plan my week"), icon: CalendarPlus, href: "/planner?suggest=1" },
              { label: tr("Flashcards"), icon: Layers, href: "/flashcards" },
            ].map(({ label, icon: Icon, onClick, href }) => {
              const className = "flex h-20 flex-col items-start justify-between rounded-2xl bg-muted/70 p-3 text-start text-sm font-semibold transition hover:bg-accent hover:text-accent-ink [&_svg]:size-5";
              return href ? <Link key={label} href={href} className={className}><Icon aria-hidden />{tr(label)}</Link> : <button key={label} type="button" onClick={onClick} className={className}><Icon aria-hidden />{tr(label)}</button>;
            })}
          </div>
        </Panel>

        <Panel title={tr("Weekly study activity")} href="/analytics" className="xl:col-span-2">
          {week.some((d) => d.value) ? <AreaTrend points={week} format={(v) => tr("{0} min", v)} valueName="Minutes" height={220} /> : <EmptyState compact icon={Clock3} title={tr("No study time this week")} body={tr("Time is counted while you read, practise or run a focus session.")} />}
        </Panel>

        <Panel title={tr("Today’s timetable")} href="/planner">
          {agenda.tasks.length ? (
            <ul className="space-y-1">
              {agenda.tasks.slice(0, 6).map((task) => (
                <li key={task.id}>
                  <label className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2 hover:bg-muted/60">
                    <input type="checkbox" className="size-5 shrink-0 accent-(--accent)" checked={task.done} onChange={(e) => void toggleTask(task.id, e.target.checked)} />
                    <span className="w-12 shrink-0 text-sm tabular-nums text-ink-soft">{task.start}</span>
                    <Text className={cn("min-w-0 flex-1 truncate font-medium", task.done && "text-ink-faint line-through")}>{label(task.title)}</Text>
                    <span className="size-2.5 shrink-0 rounded-full" style={{ background: subjects.get(task.subjectId ?? "")?.color ?? "var(--ink-faint)" }} />
                  </label>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState compact icon={CalendarDays} title={tr("Nothing planned today")} body={tr("Let the planner share your chapters across the week.")}><Button size="sm" asChild><Link href="/planner?suggest=1">{tr("Plan my week")}</Link></Button></EmptyState>
          )}
        </Panel>

        <Panel title={tr("Subject progress")} href="/progress" className="xl:col-span-2">
          <ul className="grid grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
            {stats.filter((s) => s.chapters).map((s) => (
              <li key={s.subject.id} style={subjectStyle(s.subject.color)} className="flex items-center gap-4">
                <Ring value={s.preparation} size={54} stroke={6} label={tr("{0} preparation", nameOf(s.subject))} className="text-sub-text"><span className="text-xs font-bold tabular-nums">{s.preparation}%</span></Ring>
                <div className="min-w-0"><p className="truncate font-semibold">{nameOf(s.subject)}</p><p className="text-sm text-ink-soft">{tr("{0} of {1} chapters, {2}", s.completed, s.chapters, formatDuration(s.seconds))}</p></div>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={tr("Upcoming exams")} action={<Button variant="ghost" size="sm" asChild><Link href="/planner?exam=1"><Plus /> {tr("Add")}</Link></Button>}>
          {agenda.exams.length ? (
            <ul className="space-y-2">
              {agenda.exams.slice(0, 4).map((exam) => {
                const days = daysBetween(today, exam.day);
                return (
                  <li key={exam.id} style={subjectStyle(subjects.get(exam.subjectId ?? "")?.color)} className="flex items-center gap-3 rounded-2xl bg-sub-soft p-3">
                    <span className="w-12 text-center font-display text-2xl font-extrabold leading-none text-sub-text">{days}<span className="block font-sans text-[0.7rem] font-semibold">{days === 1 ? tr("day") : tr("days")}</span></span>
                    <span className="min-w-0"><Text className="block truncate font-semibold">{label(exam.title)}</Text><span className="text-sm text-ink-soft">{formatDay(exam.day, { weekday: "short", day: "numeric", month: "short" })}{exam.time && `, ${exam.time}`}</span></span>
                  </li>
                );
              })}
            </ul>
          ) : <EmptyState compact icon={CalendarDays} title={tr("No exam dates yet")} body={tr("Add your date sheet to see the countdown and get a better plan.")} />}
        </Panel>

        <Panel title={tr("My subjects")} href="/library" className="xl:col-span-3">
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            {books.map((book) => (
              <li key={book.id}>
                <Link href={bookHref(book.id)} style={subjectStyle(book.color ?? subjects.get(book.subjectId)?.color)} className="flex h-full items-center gap-3 rounded-2xl bg-sub-soft p-3 transition hover:brightness-97 dark:hover:brightness-115">
                  <SubjectBadge subject={subjects.get(book.subjectId)} className="size-12 bg-surface" />
                  <span className="min-w-0 flex-1"><span className="block text-sm font-bold leading-snug"><bdi>{nameOf(book)}</bdi></span></span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel title={tr("Revision reminders")} href="/revision">
          {agenda.due.length ? <RowList rows={agenda.due.slice(0, 5).map((c) => ({ id: c.id, href: chapterHref(c), title: c.title, note: c.nextRevision! < today ? "Overdue" : c.nextRevision === today ? tr("Today") : formatDay(c.nextRevision!), color: subjects.get(c.subjectId)?.color }))} /> : <EmptyState compact icon={Brain} title={tr("Nothing to revise yet")} body={tr("Finish a chapter and its first revision is set for the next day.")} />}
        </Panel>
        <Panel title={tr("Pending exercises")} href="/exercises">
          {pendingExercises.length ? <RowList rows={pendingExercises.map((c) => ({ id: c.id, href: readerHref(c.bookId, c.exerciseStart), title: c.title, note: nameOfBook(c.bookId), color: subjects.get(c.subjectId)?.color }))} /> : <EmptyState compact icon={SquarePen} title={tr("No exercises waiting")} body={tr("Exercises appear here once you start reading a chapter.")} />}
        </Panel>
        <Panel title={tr("Important questions")} href="/questions/important">
          {agenda.important.length ? <RowList rows={agenda.important.map((q) => ({ id: q.id, href: "/questions/important", title: q.text, note: nameOfSubject(q.subjectId), color: subjects.get(q.subjectId)?.color }))} /> : <EmptyState compact icon={Star} title={tr("No starred questions")} body={tr("Star a question to keep it here for exam week.")} />}
        </Panel>
        <Panel title={tr("Recently opened books")} href="/recent" className="xl:col-span-2">
          {recent.length ? (
            <ul className="scroll-thin flex gap-4 overflow-x-auto pb-2">{recent.slice(0, 7).map((b) => <li key={b.id} className="w-24 shrink-0 sm:w-28"><Link href={readerHref(b.id, b.lastPage)}><BookCover book={b} subject={subjects.get(b.subjectId)} /><span className="mt-2 line-clamp-2 text-sm font-semibold">{nameOf(b)}</span></Link></li>)}</ul>
          ) : <EmptyState compact icon={Library} title={tr("No books opened yet")} body={tr("Books you open will line up here.")} />}
        </Panel>
        <Panel title={tr("Recent notes")} href="/notes">
          {agenda.notes.length ? <RowList rows={agenda.notes.map((n) => ({ id: n.id, href: `/notes?id=${n.id}`, title: n.title || tr("Untitled note"), note: new Date(n.updatedAt).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" }), color: subjects.get(n.subjectId ?? "")?.color }))} /> : <EmptyState compact icon={NotebookPen} title={tr("No notes yet")} body={tr("Write one here, or while reading.")}><Button size="sm" onClick={() => setQuickNote({})}><Plus /> {tr("New note")}</Button></EmptyState>}
        </Panel>
      </div>
      <BookEditor />
    </div>
  );
}

function RowList({ rows }: { rows: { id: string; href: string; title: string; note: string; color?: string }[] }) {
  return (
    <ul className="-mx-2">
      {rows.map((row) => (
        <li key={row.id}>
          <Link href={row.href} className="flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-muted/60">
            <span className="h-8 w-1 shrink-0 rounded-full" style={{ background: row.color ?? "var(--ink-faint)" }} />
            <span className="min-w-0 flex-1"><Text className="line-clamp-2 text-sm font-semibold">{row.title}</Text><span className="block text-xs text-ink-soft">{row.note}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
