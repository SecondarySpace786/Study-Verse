"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Trash2, Trophy } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { dateLocale, nameOf, tr } from "@/lib/i18n";
import { EmptyState, PageHeader, PageSkeleton, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/fields";
import { useDisplayLabel, useSubjects } from "@/hooks/use-data";
import { formatClock } from "@/lib/dates";
import { db } from "@/lib/db";
import { averageTestScore } from "@/lib/stats";
import { summarize } from "@/lib/tests";

const LineTrend = dynamic(() => import("@/components/analytics/charts").then((m) => m.LineTrend), { ssr: false, loading: () => <div className="skeleton h-56" /> });

export function ResultsView() {
  const label = useDisplayLabel();
  const subjects = useSubjects();
  const tests = useLiveQuery(() => db.tests.orderBy("startedAt").reverse().toArray(), []);
  const [subject, setSubject] = useState("");
  if (!tests || !subjects) return <PageSkeleton />;
  const shown = tests.filter((t) => t.finishedAt && (!subject || t.questions.some((q) => q.subjectId === subject)));
  const day = (time: number) => new Date(time).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" });
  if (!tests.some((t) => t.finishedAt)) return <><PageHeader title={tr("Test Results")} /><EmptyState icon={Trophy} title={tr("No results yet")} body={tr("Finish a test to see your marks, weak topics and progress.")}><Button asChild><Link href="/quizzes">{tr("Take a test")}</Link></Button></EmptyState></>;
  return (
    <>
      <PageHeader title={tr("Test Results")} subtitle={tr("{0} tests, average {1}%", shown.length, averageTestScore(shown) ?? 0)}><Select aria-label={tr("Subject")} className="w-auto" value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">{tr("All subjects")}</option>{subjects.map((s) => <option key={s.id} value={s.id}>{nameOf(s)}</option>)}</Select></PageHeader>
      {shown.length > 1 && <section className="card mb-6 p-5"><h2 className="mb-3 text-lg font-bold">{tr("Score over time")}</h2><LineTrend points={[...shown].reverse().map((t) => ({ label: day(t.startedAt), value: summarize(t).percent }))} format={(v) => `${v}%`} valueName="Score" max={100} /></section>}
      <ul className="card divide-y">
        {shown.map((t) => {
          const s = summarize(t);
          return (
            <li key={t.id} className="flex items-center gap-2 pe-3 hover:bg-muted/50"><Link href={`/results/view?id=${t.id}`} className="flex min-w-0 flex-1 items-center gap-4 py-4 ps-5"><span className="w-16 font-display text-2xl font-extrabold tabular-nums">{s.percent}%</span><span className="min-w-0 flex-1"><Text className="block truncate font-semibold">{label(t.config.title)}</Text><span className="text-sm text-ink-soft">{tr("{0}, {1} of {2} marks, {3}{4}", day(t.startedAt), s.obtained, s.total, formatClock(t.seconds), s.pending > 0 && tr(", {0} to mark", s.pending))}</span></span></Link><Button variant="ghost" size="icon-sm" aria-label={tr("Delete result")} onClick={() => { void db.tests.delete(t.id); toast.success(tr("Result deleted"), { action: { label: tr("Undo"), onClick: () => void db.tests.put(t) } }); }}><Trash2 /></Button></li>
          );
        })}
      </ul>
    </>
  );
}
