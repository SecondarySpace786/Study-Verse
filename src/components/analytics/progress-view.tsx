"use client";

import Link from "next/link";
import { nameOf, tr } from "@/lib/i18n";
import { PageHeader, PageSkeleton, StatusDot, SubjectBadge, subjectStyle, Text } from "@/components/shared/bits";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { useStudyData } from "@/hooks/use-data";
import { formatDuration } from "@/lib/format";
import { chapterHref } from "@/lib/links";
import { activeChapters, chapterPreparation, chapterScores, overallPreparation, subjectStats } from "@/lib/stats";

export function ProgressView() {
  const data = useStudyData();
  if (!data) return <PageSkeleton />;
  const scores = chapterScores(data.tests);
  const books = new Map(data.books.map((b) => [b.id, b]));
  const chapters = activeChapters(data);
  const overall = overallPreparation(data);
  return (
    <>
      <PageHeader title={tr("Progress Tracking")} />
      <section className="mb-6 flex flex-col items-center gap-6 rounded-[1.75rem] bg-rail p-6 text-white sm:flex-row sm:p-8">
        <Ring value={overall} label={tr("Exam preparation")} size={150} stroke={14} className="text-gold"><span className="font-display text-4xl font-extrabold tabular-nums text-white">{overall}%</span></Ring>
        <div><h2 className="text-2xl font-bold">{tr("Exam preparation")}</h2><p className="mt-2 max-w-xl leading-relaxed text-white/80">{tr("Each chapter earns 40% for reading its pages, 20% for finishing the exercise, 25% for test scores and 15% for three rounds of revision.")}</p></div>
      </section>
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {subjectStats(data).map((s) => {
          const own = chapters.filter((c) => c.subjectId === s.subject.id);
          return (
            <section key={s.subject.id} style={subjectStyle(s.subject.color)} className="card p-5">
              <header className="mb-4 flex items-center gap-3"><SubjectBadge subject={s.subject} className="size-12" /><div className="min-w-0 flex-1"><h2 className="truncate text-lg font-bold">{nameOf(s.subject)}</h2><p className="text-sm text-ink-soft">{tr("{0} of {1} chapters, {2}{3}", s.completed, s.chapters, formatDuration(s.seconds), s.averageScore !== null && tr(", tests {0}%", s.averageScore))}</p></div><span className="font-display text-2xl font-extrabold tabular-nums text-sub-text">{s.preparation}%</span></header>
              {own.length ? <ul className="scroll-thin max-h-72 space-y-3 overflow-y-auto pe-2">{own.map((c) => { const value = Math.round(chapterPreparation(c, books.get(c.bookId), scores.get(c.id)) * 100); return <li key={c.id}><Link href={chapterHref(c)} className="block"><span className="mb-1 flex items-center justify-between gap-3"><Text className="min-w-0 flex-1 truncate text-sm font-semibold">{c.title}</Text><StatusDot status={c.status} /><span className="w-9 text-end text-sm font-semibold tabular-nums">{value}%</span></span><ProgressBar label={c.title} value={value} className="h-1.5" /></Link></li>; })}</ul> : <p className="text-sm text-ink-soft">{tr("No chapters yet.")} <Link href={`/book?subject=${s.subject.id}`} className="font-semibold text-accent-text hover:underline">{tr("Open the book page")}</Link> {tr("to add them.")}</p>}
            </section>
          );
        })}
      </div>
    </>
  );
}
