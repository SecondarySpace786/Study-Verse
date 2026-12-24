"use client";

import { ChevronLeft, ChevronRight, Clock3, Flag, Grid3x3, Send, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { tr } from "@/lib/i18n";
import { answerOf, OptionList, TYPE_LABELS } from "@/components/exercises/question-card";
import { EmptyState, PageSkeleton, subjectStyle, Text } from "@/components/shared/bits";
import { RefreshButton } from "@/components/sync/refresh-button";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/fields";
import { useDisplayLabel, useSubjectMap } from "@/hooks/use-data";
import { formatClock } from "@/lib/dates";
import { db } from "@/lib/db";
import { isAnswered, isChoice } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { setStudyContext } from "@/services/study-time";
import { finishTest } from "@/services/tests";
import type { TestAnswer, TestResult } from "@/types";

export function TakeView() {
  const id = useSearchParams().get("id");
  const [test, setTest] = useState<TestResult | null>();
  useEffect(() => {
    let live = true;
    void (id ? db.tests.get(id) : Promise.resolve(undefined)).then((t) => live && setTest(t ?? null));
    return () => {
      live = false;
    };
  }, [id]);
  if (test === undefined) return <main className="p-6"><PageSkeleton /></main>;
  if (!test || test.finishedAt) return <main className="mx-auto max-w-xl p-6 pt-20"><EmptyState icon={Clock3} title={test ? tr("This test is finished") : tr("Test not found")} body={test ? tr("You can review every answer in its result.") : tr("It may have been discarded.")}><Button asChild><Link href={test ? `/results/view?id=${test.id}` : "/quizzes"}>{test ? tr("See result") : tr("Back to tests")}</Link></Button></EmptyState></main>;
  return <Runner key={test.id} initial={test} />;
}

function Runner({ initial }: { initial: TestResult }) {
  const label = useDisplayLabel();
  const router = useRouter();
  const subjects = useSubjectMap();
  const { config, questions } = initial;
  const [answers, setAnswers] = useState(initial.answers);
  const [index, setIndex] = useState(0);
  const [seconds, setSeconds] = useState(initial.seconds);
  const [checked, setChecked] = useState<number[]>([]);
  const [map, setMap] = useState(false);
  const submitted = useRef(false);
  const state = useRef({ answers, seconds });
  useEffect(() => {
    state.current = { answers, seconds };
  }, [answers, seconds]);
  const limit = config.minutes * 60;
  const question = questions[index];
  const answer = answers[index];
  const practice = config.mode === "practice";
  const revealed = practice && checked.includes(index);

  const finish = useCallback(async () => {
    if (submitted.current) return;
    submitted.current = true;
    await finishTest({ ...initial, ...state.current });
    router.replace(`/results/view?id=${initial.id}`);
  }, [initial, router]);

  useEffect(() => {
    let last = Date.now();
    const timer = setInterval(() => {
      const passed = Math.round((Date.now() - last) / 1000);
      if (passed < 1) return;
      last += passed * 1000;
      setSeconds((s) => s + passed);
    }, 500);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (limit && seconds >= limit) void finish();
  }, [finish, limit, seconds]);

  const saveTick = Math.floor(seconds / 5);
  useEffect(() => {
    if (!submitted.current) void db.tests.update(initial.id, { answers, seconds: state.current.seconds });
  }, [answers, initial.id, saveTick]);
  useEffect(() => {
    setStudyContext({ kind: "test", subjectId: question.subjectId, bookId: question.bookId, chapterId: question.chapterId });
  }, [question]);
  useEffect(() => () => setStudyContext(null), []);

  const change = (changes: Partial<TestAnswer>) => setAnswers(answers.map((a, i) => (i === index ? { ...a, ...changes } : a)));
  const done = answers.filter(isAnswered).length;
  const submit = async () => {
    const missing = questions.length - done;
    const flagged = answers.filter((a) => a.review).length;
    const notes = [missing && tr("{0} not answered", missing), flagged && tr("{0} for review", flagged)].filter(Boolean).join(", ");
    if (await confirm({ title: tr("Submit this test?"), body: notes ? tr("You still have {0}.", notes) : tr("Every question is answered."), action: tr("Submit test") })) await finish();
  };
  const left = limit ? limit - seconds : seconds;
  const navigator = (
    <>
      <ol className="grid grid-cols-6 gap-2 lg:grid-cols-5">
        {questions.map((q, i) => (
          <li key={q.id}><button type="button" aria-label={tr("Question {0}, {1}{2}", i + 1, isAnswered(answers[i]) ? tr("answered") : tr("not answered"), answers[i].review ? tr(", marked for review") : "")} aria-current={i === index || undefined} onClick={() => { setIndex(i); setMap(false); }} className={cn("relative grid aspect-square w-full place-items-center rounded-xl border text-sm font-bold tabular-nums transition hover:border-accent", isAnswered(answers[i]) && "border-accent bg-accent text-accent-ink", i === index && "ring-2 ring-accent-text ring-offset-2 ring-offset-surface")}>{i + 1}{answers[i].review && <Flag className="absolute -end-1 -top-1 size-4 fill-gold text-gold" />}</button></li>
        ))}
      </ol>
      <dl className="mt-5 space-y-1 text-sm"><div className="flex justify-between"><dt className="text-ink-soft">{tr("Answered")}</dt><dd className="font-bold">{done}</dd></div><div className="flex justify-between"><dt className="text-ink-soft">{tr("Not answered")}</dt><dd className="font-bold">{questions.length - done}</dd></div><div className="flex justify-between"><dt className="text-ink-soft">{tr("For review")}</dt><dd className="font-bold">{answers.filter((a) => a.review).length}</dd></div></dl>
    </>
  );

  const marksEach = Math.round((config.totalMarks / questions.length) * 10) / 10;

  return (
    <div style={subjectStyle(subjects.get(question.subjectId)?.color)} className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 border-b bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-3 sm:gap-3 sm:px-6">
          <Button variant="ghost" size="icon" aria-label={tr("Leave and resume later")} title={tr("Leave and resume later")} asChild><Link href="/quizzes"><X /></Link></Button>
          <Text className="min-w-0 flex-1 truncate font-bold">{label(config.title)}</Text>
          <RefreshButton />
          <span role="timer" aria-label={limit ? tr("Time left") : tr("Time taken")} className={cn("flex items-center gap-2 rounded-xl bg-muted px-3 py-2 font-bold tabular-nums", limit > 0 && left <= 60 && "bg-bad/15 text-bad")}><Clock3 className="size-4" />{formatClock(left)}</span>
          <Button variant="outline" size="icon" className="lg:hidden" aria-label={tr("Question list")} onClick={() => setMap(true)}><Grid3x3 /></Button>
          <Button onClick={() => void submit()}><Send /> <span className="max-sm:hidden">{tr("Submit")}</span></Button>
        </div>
        <div className="h-1 bg-muted"><div className="h-full bg-accent transition-all" style={{ width: `${(done / questions.length) * 100}%` }} /></div>
      </header>
      <main className="mx-auto grid grid-cols-1 w-full max-w-7xl flex-1 items-start gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_18rem]">
        <section className="card p-5 sm:p-8">
          <div className="mb-4 flex flex-wrap items-center gap-3 text-sm"><span className="font-display text-lg font-bold">{tr("Question {0} of {1}", index + 1, questions.length)}</span><span className="text-ink-soft">{tr(TYPE_LABELS[question.type])}, {marksEach} {marksEach === 1 ? tr("mark") : tr("marks")}</span><Button variant={answer.review ? "tint" : "ghost"} size="sm" className="ms-auto" aria-pressed={answer.review} onClick={() => change({ review: !answer.review })}><Flag /> {tr("Mark for review")}</Button></div>
          <Text as="p" className="mb-6 whitespace-pre-line text-xl font-semibold leading-relaxed [&.urdu]:font-normal">{question.text}</Text>
          {isChoice(question) ? <OptionList question={question} choice={answer.choice} revealed={revealed} onChoose={revealed ? undefined : (choice) => change({ choice: choice === answer.choice ? undefined : choice })} /> : <Textarea key={question.id} aria-label={tr("Your answer")} readOnly={revealed} placeholder={tr("Write your answer")} className={question.type === "long" ? "min-h-64" : "min-h-32"} value={answer.text ?? ""} onChange={(e) => change({ text: e.target.value })} />}
          {revealed && <div className="mt-5 rounded-2xl bg-muted/70 p-4"><p className="text-xs font-semibold text-ink-soft">{tr("Answer")}</p><Text as="p" className="whitespace-pre-line">{answerOf(question) || tr("No answer is saved for this question.")}</Text>{question.explanation && <Text as="p" className="mt-2 text-ink-soft">{question.explanation}</Text>}</div>}
          <div className="mt-8 flex flex-wrap gap-2 border-t pt-5">
            <Button variant="outline" disabled={!index} onClick={() => setIndex(index - 1)}><ChevronLeft className="rtl:rotate-180" /> {tr("Previous")}</Button>
            {practice && !revealed && <Button variant="soft" disabled={!isAnswered(answer)} onClick={() => setChecked([...checked, index])}>{tr("Check answer")}</Button>}
            {index < questions.length - 1 ? <Button className="ms-auto" onClick={() => setIndex(index + 1)}>{tr("Next")} <ChevronRight className="rtl:rotate-180" /></Button> : <Button className="ms-auto" onClick={() => void submit()}><Send /> {tr("Submit test")}</Button>}
          </div>
        </section>
        <aside className="card sticky top-24 p-5 max-lg:hidden"><h2 className="mb-4 text-lg font-bold">{tr("Questions")}</h2>{navigator}</aside>
      </main>
      {map && <Dialog open onOpenChange={setMap} title={tr("Questions")}>{navigator}</Dialog>}
    </div>
  );
}
