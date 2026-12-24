"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, Check, CircleDashed, RotateCcw, Trophy, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { dateLocale, nameOf, tr } from "@/lib/i18n";
import { answerOf, OptionList } from "@/components/exercises/question-card";
import { EmptyState, PageSkeleton, subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/fields";
import { ProgressBar, Ring } from "@/components/ui/progress";
import { useChapterMap, useDisplayLabel, useSubjectMap } from "@/hooks/use-data";
import { formatClock } from "@/lib/dates";
import { db } from "@/lib/db";
import { isAnswered, isChoice, scoreOf, summarize } from "@/lib/tests";
import { cn, percent } from "@/lib/utils";
import { markWritten, startTest } from "@/services/tests";
import type { TestResult } from "@/types";

type Filter = "all" | "wrong" | "unanswered" | "pending";

export function ResultView() {
  const id = useSearchParams().get("id");
  const test = useLiveQuery(async () => (id ? ((await db.tests.get(id)) ?? null) : null), [id]);
  if (test === undefined) return <PageSkeleton />;
  if (!test?.finishedAt) return <EmptyState icon={Trophy} title={tr("Result not found")} body={tr("It may have been deleted, or the test is not finished.")}><Button asChild><Link href="/results">{tr("All results")}</Link></Button></EmptyState>;
  return <Result test={test} />;
}

function topicScores(test: TestResult, topicName: (chapterId: string | undefined, subjectId: string) => string) {
  const groups = new Map<string, { sum: number; count: number }>();
  test.questions.forEach((q, i) => {
    const name = q.topic || topicName(q.chapterId, q.subjectId);
    const group = groups.get(name) ?? { sum: 0, count: 0 };
    groups.set(name, { sum: group.sum + (scoreOf(q, test.answers[i]) ?? 0), count: group.count + 1 });
  });
  return [...groups].map(([name, { sum, count }]) => ({ name, count, score: percent(sum, count) })).sort((a, b) => a.score - b.score);
}

function Result({ test }: { test: TestResult }) {
  const label = useDisplayLabel();
  const router = useRouter();
  const subjects = useSubjectMap();
  const chapters = useChapterMap();
  const [filter, setFilter] = useState<Filter>("all");
  const s = summarize(test);
  const topics = topicScores(test, (c, subject) => chapters.get(c ?? "")?.title ?? (subjects.has(subject) ? nameOf(subjects.get(subject)!) : "Other"));
  const retake = async () => {
    const next = await startTest(test.config);
    if (next) router.push(`/quizzes/take?id=${next.id}`);
    else toast.error(tr("Its questions are no longer in your bank."));
  };
  const rows = test.questions.map((question, index) => ({ question, index, answer: test.answers[index], score: scoreOf(question, test.answers[index]) }));
  const passes: Record<Filter, (r: (typeof rows)[number]) => boolean> = { all: () => true, wrong: (r) => isAnswered(r.answer) && r.score !== undefined && r.score < 1, unanswered: (r) => !isAnswered(r.answer), pending: (r) => r.score === undefined };

  return (
    <div className="space-y-6">
      <Link href="/results" className="inline-flex items-center gap-2 text-sm font-semibold text-ink-soft hover:text-ink"><ArrowLeft className="size-4 rtl:rotate-180" /> {tr("All results")}</Link>
      <section className="card flex flex-col gap-8 p-6 sm:flex-row sm:items-center sm:p-8">
        <Ring value={s.percent} label={tr("Score")} size={168} stroke={15} className={cn("mx-auto sm:mx-0", s.percent >= 60 ? "text-good" : s.percent >= 40 ? "text-gold" : "text-bad")}><span className="font-display text-4xl font-extrabold tabular-nums">{s.percent}%</span></Ring>
        <div className="min-w-0 flex-1">
          <Text as="h1" className="text-2xl font-extrabold sm:text-3xl">{label(test.config.title)}</Text>
          <p className="mt-1 text-ink-soft">{tr("{0} of {1} marks in {2}, {3}", s.obtained, s.total, formatClock(test.seconds), new Date(test.startedAt).toLocaleDateString(dateLocale(), { dateStyle: "long" }))}</p>
          <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">{[["Correct", s.correct], ["Partly correct", s.partial], ["Incorrect", s.incorrect], ["Not answered", s.unanswered], ["To mark", s.pending]].filter(([k, v]) => v || k === "Correct" || k === "Incorrect").map(([k, v]) => <div key={k}><dt className="text-sm text-ink-soft">{tr(String(k))}</dt><dd className="font-display text-2xl font-bold tabular-nums">{v}</dd></div>)}</dl>
          <div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => void retake()}><RotateCcw /> {tr("Take again")}</Button>{s.incorrect > 0 && <Button variant="soft" asChild><Link href="/quizzes?new=1&source=incorrect">{tr("Practise my mistakes")}</Link></Button>}</div>
        </div>
      </section>
      {s.pending > 0 && <p role="status" className="rounded-2xl border border-gold bg-gold/10 p-4 font-medium">{tr("{0} written {1} your marking. Compare each with the saved answer below, then choose a mark.", s.pending, s.pending === 1 ? tr("answer needs") : tr("answers need"))}</p>}
      <section className="card p-5"><h2 className="mb-4 text-lg font-bold">{tr("Score by topic")}</h2><ul className="space-y-3.5">{topics.map((topic) => <li key={topic.name}><div className="mb-1 flex items-baseline justify-between gap-3"><Text className="min-w-0 truncate font-semibold">{topic.name}</Text><span className="shrink-0 text-sm tabular-nums"><b>{topic.score}%</b> <span className="text-ink-soft">{tr("of {0}{1}", topic.count, topic.score < 60 && tr(", weak"))}</span></span></div><ProgressBar label={topic.name} value={topic.score} /></li>)}</ul></section>
      <section>
        <div className="mb-4 flex flex-wrap items-center gap-2"><h2 className="me-auto text-xl font-bold">{tr("Review answers")}</h2>{(["all", "wrong", "unanswered", "pending"] as const).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{{ all: "All", wrong: "Incorrect", unanswered: "Not answered", pending: "To mark" }[f]} {rows.filter(passes[f]).length}</Chip>)}</div>
        <ol className="space-y-4">
          {rows.filter(passes[filter]).map(({ question, index, answer, score }) => (
            <li key={question.id} style={subjectStyle(subjects.get(question.subjectId)?.color)} className="card p-5">
              <div className="mb-2 flex items-center gap-2 text-sm font-semibold"><span className="text-ink-soft">{tr("Question {0}", index + 1)}</span>{score === undefined ? <span className="ms-auto flex items-center gap-1.5 text-warn"><CircleDashed className="size-4" /> {tr("To mark")}</span> : score >= 1 ? <span className="ms-auto flex items-center gap-1.5 text-good"><Check className="size-4" /> {tr("Correct")}</span> : <span className="ms-auto flex items-center gap-1.5 text-bad"><X className="size-4" /> {!isAnswered(answer) ? tr("Not answered") : score > 0 ? tr("Partly correct") : tr("Incorrect")}</span>}</div>
              <Text as="p" className="mb-4 whitespace-pre-line text-lg font-semibold [&.urdu]:font-normal">{question.text}</Text>
              {isChoice(question) ? <OptionList question={question} choice={answer.choice} revealed /> : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2"><div className="rounded-xl border p-4"><p className="text-xs font-semibold text-ink-soft">{tr("Your answer")}</p><Text as="p" className="whitespace-pre-line">{answer.text || tr("Nothing written")}</Text></div><div className="rounded-xl bg-muted/70 p-4"><p className="text-xs font-semibold text-ink-soft">{tr("Saved answer")}</p><Text as="p" className="whitespace-pre-line">{answerOf(question) || tr("None saved. Check your textbook.")}</Text></div></div>
              )}
              {question.explanation && <Text as="p" className="mt-3 text-ink-soft">{question.explanation}</Text>}
              {!isChoice(question) && isAnswered(answer) && <div className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4"><span className="me-1 text-sm font-semibold">{tr("Mark it")}</span>{([[0, "Wrong"], [0.5, "Half"], [0.75, "Mostly right"], [1, "Full marks"]] as const).map(([value, label]) => <Chip key={value} active={score === value} onClick={() => void markWritten(test, index, value)}>{tr(label)}</Chip>)}</div>}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
