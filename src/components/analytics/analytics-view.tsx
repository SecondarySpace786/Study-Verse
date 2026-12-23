"use client";

import { BarChart3 } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { nameOf, tr } from "@/lib/i18n";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Input, Segmented } from "@/components/ui/fields";
import { useStudyData } from "@/hooks/use-data";
import { addDays, dayKey, dayRange, weekStart } from "@/lib/dates";
import { formatDay, formatDuration } from "@/lib/format";
import { averageTestScore, overallPreparation, studyStreak, subjectStats, totalSeconds, weakChapters, activeChapters, isChapterDone } from "@/lib/stats";
import { summarize } from "@/lib/tests";
import { groupBy, percent } from "@/lib/utils";

const loading = () => <div className="skeleton h-56" />;
const Columns = dynamic(() => import("@/components/analytics/charts").then((m) => m.Columns), { ssr: false, loading });
const SubjectBars = dynamic(() => import("@/components/analytics/charts").then((m) => m.SubjectBars), { ssr: false, loading });
const LineTrend = dynamic(() => import("@/components/analytics/charts").then((m) => m.LineTrend), { ssr: false, loading });

type Range = "today" | "week" | "month" | "this-month" | "custom";
type Bucket = "day" | "week" | "month";

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return <div className="bg-surface p-4 sm:p-5"><dt className="text-sm text-ink-soft">{tr(label)}</dt><dd className="font-display text-2xl font-extrabold leading-tight">{value}</dd>{note && <dd className="mt-0.5 text-xs text-ink-soft">{note}</dd>}</div>;
}

function Card({ title, note, children, wide }: { title: string; note?: string; children: React.ReactNode; wide?: boolean }) {
  return <section className={`card min-w-0 p-5 ${wide ? "lg:col-span-2" : ""}`}><h2 className="text-lg font-bold">{title}</h2>{note && <p className="mb-3 text-sm text-ink-soft">{note}</p>}<div className="mt-3">{children}</div></section>;
}

export function AnalyticsView() {
  const data = useStudyData();
  const today = dayKey();
  const [range, setRange] = useState<Range>("week");
  const [custom, setCustom] = useState({ from: addDays(today, -13), to: today });
  const [bucket, setBucket] = useState<Bucket>("day");
  if (!data) return <PageSkeleton />;

  const from = { today, week: addDays(today, -6), month: addDays(today, -29), "this-month": `${today.slice(0, 7)}-01`, custom: custom.from }[range];
  const to = range === "custom" ? custom.to : today;
  const sessions = data.sessions.filter((s) => s.day >= from && s.day <= to);
  const tests = data.tests.filter((t) => t.finishedAt && dayKey(t.startedAt) >= from && dayKey(t.startedAt) <= to);
  const days = dayRange(from, to).slice(0, 1100);
  const perDay = groupBy(sessions, (s) => s.day);
  const keyOf = (day: string) => (bucket === "day" ? day : bucket === "week" ? weekStart(day) : day.slice(0, 7));
  const buckets = [...new Set(days.map(keyOf))].map((key) => ({
    label: bucket === "month" ? formatDay(`${key}-01`, { month: "short", year: "2-digit" }) : formatDay(key),
    value: Math.round(totalSeconds(days.filter((d) => keyOf(d) === key).flatMap((d) => perDay[d] ?? [])) / 60),
  }));
  const stats = subjectStats(data).filter((s) => s.chapters || s.seconds || s.averageScore !== null);
  const ranked = [...stats].filter((s) => s.preparation > 0).sort((a, b) => b.preparation - a.preparation);
  const chapters = activeChapters(data);
  const revised = chapters.filter((c) => c.revisionStep > 0).length;
  const done = chapters.filter(isChapterDone).length;
  const total = totalSeconds(sessions);
  const average = averageTestScore(tests);
  const minutes = (v: number) => formatDuration(v * 60);
  const pct = (v: number) => `${v}%`;
  const weak = weakChapters(data).length;

  return (
    <>
      <PageHeader title={tr("Study Analytics")} subtitle={tr("Built only from the time, chapters, tests and revisions recorded on this device.")} />
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Segmented label={tr("Period")} value={range} onChange={setRange} options={[{ value: "today", label: tr("Today") }, { value: "week", label: tr("7 days") }, { value: "month", label: tr("30 days") }, { value: "this-month", label: tr("This month") }, { value: "custom", label: tr("Custom") }]} />
        {range === "custom" && <div className="flex items-center gap-2"><Input type="date" aria-label={tr("From")} className="w-auto" max={custom.to} value={custom.from} onChange={(e) => e.target.value && setCustom({ ...custom, from: e.target.value })} /><span className="text-ink-soft">{tr("to")}</span><Input type="date" aria-label={tr("To")} className="w-auto" min={custom.from} max={today} value={custom.to} onChange={(e) => e.target.value && setCustom({ ...custom, to: e.target.value })} /></div>}
      </div>
      <dl className="card mb-6 grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
        <Tile label={tr("Study time")} value={formatDuration(total)} note={tr("{0} a day", formatDuration(total / Math.max(1, days.length)))} />
        <Tile label={tr("Average test score")} value={average === null ? tr("No tests") : `${average}%`} note={tr("{0} finished", tests.length)} />
        <Tile label={tr("Exam preparation")} value={`${overallPreparation(data)}%`} note={tr("All time")} />
        <Tile label={tr("Study streak")} value={tr("{0} days", studyStreak(data.sessions))} />
        <Tile label={tr("Strongest subject")} value={ranked[0] ? nameOf(ranked[0].subject) : tr("Not enough data")} note={ranked[0] && tr("{0}% prepared", ranked[0].preparation)} />
        <Tile label={tr("Needs most work")} value={ranked.length > 1 ? nameOf(ranked.at(-1)!.subject) : tr("Not enough data")} note={ranked.length > 1 ? tr("{0}% prepared", ranked.at(-1)!.preparation) : undefined} />
        <Tile label={tr("Chapters completed")} value={tr("{0} of {1}", done, chapters.length)} />
        <Tile label={tr("Chapters revised")} value={tr("{0} of {1}", revised, chapters.length)} note={weak ? tr("{0} need attention", weak) : undefined} />
      </dl>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title={tr("Study time")} wide>
          <div className="mb-3"><Segmented label={tr("Group by")} value={bucket} onChange={setBucket} options={[{ value: "day", label: tr("Daily") }, { value: "week", label: tr("Weekly") }, { value: "month", label: tr("Monthly") }]} /></div>
          {total ? <Columns points={buckets} format={minutes} valueName={tr("Time")} height={260} /> : <EmptyState compact icon={BarChart3} title={tr("No study time in this period")} body={tr("Time is counted while you read, practise or run a focus session.")}><Button size="sm" asChild><Link href="/continue">{tr("Continue reading")}</Link></Button></EmptyState>}
        </Card>
        <Card title={tr("Preparation by subject")} note={tr("Reading 40%, exercises 20%, test scores 25%, revision 15%")}><SubjectBars points={stats.map((s) => ({ label: nameOf(s.subject), value: s.preparation, color: s.subject.color }))} format={pct} valueName={tr("Prepared")} max={100} /></Card>
        <Card title={tr("Time by subject")} note={tr("In the chosen period")}>{total ? <SubjectBars points={data.subjects.map((s) => ({ label: nameOf(s), value: Math.round(totalSeconds(sessions.filter((x) => x.subjectId === s.id)) / 60), color: s.color })).filter((p) => p.value)} format={minutes} valueName={tr("Time")} /> : <p className="py-8 text-center text-ink-soft">{tr("No time recorded.")}</p>}</Card>
        <Card title={tr("Chapters completed")} note={tr("Share of each book")}><SubjectBars points={stats.filter((s) => s.chapters).map((s) => ({ label: nameOf(s.subject), value: s.completion, color: s.subject.color }))} format={pct} valueName={tr("Completed")} max={100} /></Card>
        <Card title={tr("Exercises completed")} note={tr("Share of each book")}><SubjectBars points={stats.filter((s) => s.exercises).map((s) => ({ label: nameOf(s.subject), value: percent(s.exercisesDone, s.exercises), color: s.subject.color }))} format={pct} valueName={tr("Completed")} max={100} /></Card>
        <Card title={tr("Test scores")} note={tr("In the chosen period")} wide>{tests.length ? <LineTrend points={[...tests].sort((a, b) => a.startedAt - b.startedAt).map((t) => ({ label: formatDay(dayKey(t.startedAt)), value: summarize(t).percent }))} format={pct} valueName={tr("Score")} max={100} /> : <p className="py-8 text-center text-ink-soft">{tr("No tests finished in this period.")}</p>}</Card>
      </div>
    </>
  );
}
