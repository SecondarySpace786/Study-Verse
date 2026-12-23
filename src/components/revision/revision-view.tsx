"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { BookOpen, Brain, Check, Layers, Lightbulb, RotateCcw, Star, Target } from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { EmptyState, PageHeader, PageSkeleton, STATUS_META, subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Chip, Select } from "@/components/ui/fields";
import { useStudyData, useSubjectMap } from "@/hooks/use-data";
import { dayKey, daysBetween } from "@/lib/dates";
import { formatDay } from "@/lib/format";
import { db } from "@/lib/db";
import { chapterHref, questionHref, testHref } from "@/lib/links";
import { REVISION_INTERVALS } from "@/lib/srs";
import { activeChapters, weakChapters, type WeakChapter } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { reviseChapter, setStatus } from "@/services/chapters";
import { PREP_STATUSES, type Chapter, type PrepStatus } from "@/types";

const REASONS: Record<WeakChapter["reasons"][number], string> = { "low-score": "low test score", difficult: "marked difficult", overdue: "revision is late", "needs-revision": "needs revision" };

export function RevisionView() {
  const data = useStudyData();
  const subjects = useSubjectMap();
  const extra = useLiveQuery(async () => ({
    missed: (await db.questions.filter((q) => q.wrongCount > 0 || q.revise).toArray()).sort((a, b) => b.wrongCount - a.wrongCount),
    important: await db.questions.filter((q) => q.important && !q.learned).count(),
    cards: await db.cards.where("due").belowOrEqual(dayKey()).count(),
  }), []);
  const [status, setFilter] = useState<PrepStatus>("needs-revision");
  if (!data || !extra) return <PageSkeleton />;

  const today = dayKey();
  const chapters = activeChapters(data);
  const scheduled = chapters.filter((c) => c.nextRevision).sort((a, b) => a.nextRevision!.localeCompare(b.nextRevision!));
  const overdue = scheduled.filter((c) => c.nextRevision! < today);
  const now = scheduled.filter((c) => c.nextRevision === today);
  const upcoming = scheduled.filter((c) => c.nextRevision! > today);
  const weak = weakChapters(data).slice(0, 5);
  const advice = [
    overdue.length && { text: tr("Late revisions to clear first: {0}. The longest wait is {1} days.", overdue.length, daysBetween(overdue[0].nextRevision!, today)), href: chapterHref(overdue[0]), action: tr("Open the oldest") },
    weak[0] && { text: tr("Reread “{0}”: {1}.", weak[0].chapter.title, weak[0].reasons.map((r) => tr(REASONS[r])).join(tr(", "))), href: chapterHref(weak[0].chapter), action: tr("Read chapter") },
    extra.missed.some((q) => q.wrongCount > 0) && { text: tr("{0} questions went wrong before. Test only those.", extra.missed.filter((q) => q.wrongCount > 0).length), href: testHref({ source: "incorrect" }), action: tr("Fix my mistakes") },
    extra.cards && { text: tr("Flashcards due today: {0}", extra.cards), href: "/flashcards", action: tr("Review cards") },
    extra.important && { text: tr("Important questions not learned yet: {0}", extra.important), href: "/questions/important", action: tr("Open questions") },
  ].filter((a) => !!a);
  const color = (c: Chapter) => subjects.get(c.subjectId)?.color;

  return (
    <>
      <PageHeader title={tr("Revision Center")} subtitle={tr("A finished chapter returns after {0} and {1} days. Forget one and it starts again.", REVISION_INTERVALS.slice(0, -1).join(", "), REVISION_INTERVALS.at(-1))} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {overdue.length > 0 && <Group title={tr("Overdue")} tone="text-bad" chapters={overdue} render={(c) => <ReviseRow key={c.id} chapter={c} color={color(c)} note={tr("{0} days late", daysBetween(c.nextRevision!, today))} />} />}
          <Group title={tr("Today")} chapters={now} render={(c) => <ReviseRow key={c.id} chapter={c} color={color(c)} note={tr("Round {0}", c.revisionStep + 1)} />} empty={<EmptyState compact icon={Check} title={overdue.length ? tr("Nothing new today") : tr("Nothing due today")} body={scheduled.length ? tr("The next one is listed under Coming up.") : tr("Complete a chapter and its first revision is set for the next day.")} />} />
          {upcoming.length > 0 && <Group title={tr("Coming up")} chapters={upcoming.slice(0, 10)} render={(c) => <li key={c.id} className="flex items-center gap-3 px-4 py-3"><span className="h-7 w-1 rounded-full" style={{ background: color(c) }} /><Text className="min-w-0 flex-1 truncate font-semibold">{c.title}</Text><span className="text-sm text-ink-soft">{formatDay(c.nextRevision!)}</span></li>} />}
          <section className="card overflow-hidden">
            <header className="border-b p-4"><h2 className="mb-3 text-lg font-bold">{tr("Chapter status")}</h2><div className="flex flex-wrap gap-2">{PREP_STATUSES.map((s) => <Chip key={s} active={status === s} onClick={() => setFilter(s)}><span className={cn("size-2 rounded-full", STATUS_META[s].dot)} />{tr(STATUS_META[s].label)} {chapters.filter((c) => c.status === s).length}</Chip>)}</div></header>
            <ul className="scroll-thin max-h-96 divide-y overflow-y-auto">
              {chapters.filter((c) => c.status === status).map((c) => <li key={c.id} className="flex items-center gap-3 px-4 py-2.5"><span className="h-7 w-1 shrink-0 rounded-full" style={{ background: color(c) }} /><Link href={chapterHref(c)} className="min-w-0 flex-1"><Text className="block truncate font-semibold">{c.title}</Text></Link><Select aria-label={tr("Status of {0}", c.title)} className="h-9 w-auto text-sm" value={c.status} onChange={(e) => void setStatus(c, e.target.value as PrepStatus)}>{PREP_STATUSES.map((s) => <option key={s} value={s}>{tr(STATUS_META[s].label)}</option>)}</Select></li>)}
              {!chapters.some((c) => c.status === status) && <li className="p-6 text-center text-sm text-ink-soft">{tr("No chapters have this status.")}</li>}
            </ul>
          </section>
        </div>
        <div className="space-y-6">
          <section className="rounded-(--radius-card) bg-rail p-5 text-white">
            <h2 className="mb-3 flex items-center gap-2 text-lg font-bold"><Lightbulb className="size-5 text-gold" /> {tr("What to do next")}</h2>
            {advice.length ? <ul className="space-y-4">{advice.map((a) => <li key={a.text}><p dir="auto" className="leading-relaxed text-white/90">{a.text}</p><Link href={a.href} className="text-sm font-semibold text-gold hover:underline">{a.action}</Link></li>)}</ul> : <p className="leading-relaxed text-white/85">{tr("Suggestions come from your own reading, tests and revision. Finish a chapter or take a test to get the first one.")}</p>}
          </section>
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-bold">{tr("Weak chapters")}</h2>
            {weak.length ? <ul className="space-y-3">{weak.map(({ chapter, reasons }) => <li key={chapter.id} style={subjectStyle(color(chapter))} className="flex items-center gap-3"><div className="min-w-0 flex-1"><Link href={chapterHref(chapter)}><Text className="block truncate font-semibold">{chapter.title}</Text></Link><p className="text-sm text-ink-soft">{reasons.map((r) => tr(REASONS[r])).join(tr(", "))}</p></div><Button variant="tint" size="icon-sm" aria-label={tr("Test {0}", chapter.title)} asChild><Link href={testHref({ subject: chapter.subjectId, chapter: chapter.id })}><Target /></Link></Button></li>)}</ul> : <p className="text-sm text-ink-soft">{tr("None right now.")}</p>}
          </section>
          <section className="card p-5">
            <h2 className="mb-3 text-lg font-bold">{tr("Questions to repeat")}</h2>
            {extra.missed.length ? <ul className="space-y-3">{extra.missed.slice(0, 6).map((q) => <li key={q.id}><Link href={questionHref(q.id)} className="block"><Text className="line-clamp-2 font-medium">{q.text}</Text><span className="text-xs text-ink-soft">{q.wrongCount ? tr("Missed {0} {1}", q.wrongCount, q.wrongCount === 1 ? tr("time") : tr("times")) : tr("Saved for revision")}</span></Link></li>)}</ul> : <p className="text-sm text-ink-soft">{tr("Questions you miss are collected here.")}</p>}
          </section>
          <div className="grid grid-cols-2 gap-3"><Button variant="soft" className="h-14" asChild><Link href="/flashcards"><Layers /> {tr("{0} cards due", extra.cards)}</Link></Button><Button variant="soft" className="h-14" asChild><Link href="/questions/important"><Star /> {tr("{0} important", extra.important)}</Link></Button></div>
        </div>
      </div>
    </>
  );
}

function Group({ title, chapters, render, empty, tone }: { title: string; chapters: Chapter[]; render: (chapter: Chapter) => ReactNode; empty?: ReactNode; tone?: string }) {
  return <section className="card overflow-hidden"><h2 className={cn("border-b px-4 py-3 text-lg font-bold", tone)}>{title} <span className="font-sans text-sm font-semibold text-ink-soft">{chapters.length}</span></h2>{chapters.length ? <ul className="divide-y">{chapters.map(render)}</ul> : empty}</section>;
}

function ReviseRow({ chapter, color, note }: { chapter: Chapter; color?: string; note: string }) {
  const revise = async (confident: boolean) => {
    await reviseChapter(chapter, confident);
    toast.success(confident ? tr("Next revision scheduled") : tr("It comes back tomorrow"), { action: { label: tr("Undo"), onClick: () => void db.chapters.put(chapter) } });
  };
  return (
    <li style={subjectStyle(color)} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
      <Brain className="size-5 text-sub-text" /><div className="min-w-0 flex-1 basis-40"><Text className="block font-semibold">{chapter.title}</Text><span className="text-sm text-ink-soft">{note}</span></div>
      <Button variant="outline" size="sm" asChild><Link href={chapterHref(chapter)}><BookOpen /> {tr("Read")}</Link></Button><Button variant="soft" size="sm" onClick={() => void revise(false)}><RotateCcw /> {tr("Forgot")}</Button><Button variant="sub" size="sm" onClick={() => void revise(true)}><Check /> {tr("Remembered")}</Button>
    </li>
  );
}
