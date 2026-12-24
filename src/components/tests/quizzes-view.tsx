"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { BookOpenCheck, Clock3, GraduationCap, ListChecks, Play, RotateCcw, Shuffle, SlidersHorizontal, Trash2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { dateLocale, nameOf, tr } from "@/lib/i18n";
import { PageHeader, PageSkeleton, SubjectBadge, subjectStyle, Text } from "@/components/shared/bits";
import { TestSetup } from "@/components/tests/test-setup";
import { Button } from "@/components/ui/button";
import { useDisplayLabel, useSubjects } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { isAnswered, isGradable, summarize } from "@/lib/tests";
import type { TestConfig } from "@/types";

const PRESETS: { title: string; body: string; icon: LucideIcon; config: Partial<TestConfig> }[] = [
  { title: "Quick mix", body: "10 random MCQs from every subject", icon: Shuffle, config: { count: 10, minutes: 10 } },
  { title: "Against the clock", body: "20 questions in 10 minutes", icon: Clock3, config: { count: 20, minutes: 10, totalMarks: 20 } },
  { title: "Exam paper", body: "MCQs, short and long, answers at the end", icon: GraduationCap, config: { types: ["mcq", "short", "long"], mode: "exam", count: 25, minutes: 120, totalMarks: 80 } },
  { title: "Fix my mistakes", body: "Only questions you got wrong", icon: RotateCcw, config: { source: "incorrect", types: ["mcq", "short", "long", "blank", "truefalse", "additional"], minutes: 0 } },
];

export function QuizzesView() {
  const label = useDisplayLabel();
  const params = useSearchParams();
  const router = useRouter();
  const subjects = useSubjects();
  const questions = useLiveQuery(() => db.questions.toArray(), []);
  const tests = useLiveQuery(() => db.tests.orderBy("startedAt").reverse().toArray(), []);
  const [setup, setSetup] = useState<Partial<TestConfig>>();
  if (!subjects || !questions || !tests) return <PageSkeleton />;

  const fromLink: Partial<TestConfig> | undefined = params.get("new")
    ? { subjectIds: params.get("subject") ? [params.get("subject")!] : [], chapterIds: params.get("chapter") ? [params.get("chapter")!] : [], source: (params.get("source") as TestConfig["source"] | null) ?? "all", types: params.get("chapter") ? ["mcq", "short", "long", "blank", "truefalse", "additional"] : ["mcq"] }
    : undefined;
  const active = setup ?? fromLink;
  const close = () => {
    setSetup(undefined);
    if (fromLink) router.replace("/quizzes");
  };
  const unfinished = tests.filter((t) => !t.finishedAt);
  const finished = tests.filter((t) => t.finishedAt);

  return (
    <>
      <PageHeader title={tr("Tests & Quizzes")} subtitle={tr("Build a test from your question bank. Written answers are marked by you against the saved answer.")}><Button onClick={() => setSetup({})}><SlidersHorizontal /> {tr("Custom test")}</Button></PageHeader>
      {unfinished.length > 0 && (
        <section className="mb-6 space-y-2" aria-label={tr("Unfinished tests")}>
          {unfinished.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-gold bg-gold/10 p-4"><div className="min-w-0 flex-1"><Text className="block truncate font-bold">{label(t.config.title)}</Text><span className="text-sm text-ink-soft">{tr("{0} of {1} answered", t.answers.filter(isAnswered).length, t.questions.length)}</span></div><Button size="sm" asChild><Link href={`/quizzes/take?id=${t.id}`}><Play /> {tr("Resume")}</Link></Button><Button size="icon-sm" variant="ghost" aria-label={tr("Discard test")} onClick={() => void db.tests.delete(t.id)}><Trash2 /></Button></div>
          ))}
        </section>
      )}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {PRESETS.map(({ title, body, icon: Icon, config }) => (
          <button key={title} type="button" onClick={() => setSetup(config)} className="card group flex flex-col items-start p-5 text-start transition hover:shadow-lift"><Icon className="size-7 text-accent-text transition-transform group-hover:scale-110" /><span className="mt-6 font-display text-xl font-bold">{tr(title)}</span><span className="mt-1 text-sm text-ink-soft">{tr(body)}</span></button>
        ))}
      </div>
      <h2 className="mb-3 mt-9 text-xl font-bold">{tr("By subject")}</h2>
      <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
        {subjects.map((s) => {
          const own = questions.filter((q) => q.subjectId === s.id && isGradable(q));
          return (
            <li key={s.id} style={subjectStyle(s.color)} className="card flex items-center gap-3 p-3.5"><SubjectBadge subject={s} className="size-12" /><div className="min-w-0 flex-1"><p className="truncate font-bold">{nameOf(s)}</p><p className="text-sm text-ink-soft">{tr("{0} questions ready", own.length)}</p></div>{own.length ? <Button variant="tint" size="sm" onClick={() => setSetup({ subjectIds: [s.id] })}>{tr("Set up")}</Button> : <Button variant="outline" size="sm" asChild><Link href={`/book?subject=${s.id}&tab=exercises`}>{tr("Add questions")}</Link></Button>}</li>
          );
        })}
      </ul>
      {finished.length > 0 && <><div className="mb-3 mt-9 flex items-center justify-between"><h2 className="text-xl font-bold">{tr("Recent results")}</h2><Link href="/results" className="text-sm font-semibold text-accent-text hover:underline">{tr("View all")}</Link></div><ul className="card divide-y">{finished.slice(0, 5).map((t) => <li key={t.id}><Link href={`/results/view?id=${t.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-muted/50"><BookOpenCheck className="size-5 text-ink-faint" /><Text className="min-w-0 flex-1 truncate font-semibold">{label(t.config.title)}</Text><span className="text-sm text-ink-soft max-sm:hidden">{new Date(t.startedAt).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</span><span className="font-display text-lg font-bold tabular-nums">{summarize(t).percent}%</span></Link></li>)}</ul></>}
      {!finished.length && <p className="mt-8 flex items-center gap-2 text-sm text-ink-soft"><ListChecks className="size-4" /> {tr("Your results and weak topics appear here after the first test.")}</p>}
      {active && <TestSetup key={JSON.stringify(active)} initial={active} onClose={close} />}
    </>
  );
}
