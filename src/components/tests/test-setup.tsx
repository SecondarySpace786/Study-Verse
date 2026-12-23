"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Play } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { nameOf, tr } from "@/lib/i18n";
import { TYPE_LABELS } from "@/components/exercises/question-card";
import { Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Chip, Field, Input, Segmented, Select, Switch } from "@/components/ui/fields";
import { useChapters, useSubjects } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { matchingQuestions } from "@/lib/tests";
import { startTest } from "@/services/tests";
import { QUESTION_TYPES, type Difficulty, type TestConfig } from "@/types";

const toggle = <T,>(list: T[], item: T) => (list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);

export function TestSetup({ initial, onClose }: { initial: Partial<TestConfig>; onClose: () => void }) {
  const router = useRouter();
  const subjects = useSubjects() ?? [];
  const chapters = useChapters() ?? [];
  const questions = useLiveQuery(() => db.questions.toArray(), []);
  const [config, setConfig] = useState<TestConfig>({ title: "", subjectIds: [], chapterIds: [], types: ["mcq"], difficulty: "any", count: 10, minutes: 10, totalMarks: 10, shuffle: true, mode: "practice", source: "all", ...initial });
  const [timed, setTimed] = useState((initial.minutes ?? 1) > 0);
  const change = (changes: Partial<TestConfig>) => setConfig((c) => ({ ...c, ...changes }));
  const available = matchingQuestions(questions ?? [], config).length;
  const oneSubject = config.subjectIds.length === 1 ? chapters.filter((c) => c.subjectId === config.subjectIds[0]) : [];

  const begin = async (event: FormEvent) => {
    event.preventDefault();
    const names = subjects.filter((s) => config.subjectIds.includes(s.id)).map((s) => nameOf(s));
    const chapterName = config.chapterIds.length === 1 ? chapters.find((c) => c.id === config.chapterIds[0])?.title : undefined;
    const auto = config.source === "incorrect" ? tr("Missed questions") : (chapterName ?? (names.length === 1 ? tr("{0} test", names[0]) : tr("Mixed test")));
    const test = await startTest({ ...config, title: config.title.trim() || auto, minutes: timed ? config.minutes : 0 });
    if (!test) return void toast.error(tr("No questions match these choices."));
    router.push(`/quizzes/take?id=${test.id}`);
  };

  return (
    <Dialog open wide onOpenChange={(open) => !open && onClose()} title={tr("Set up a test")} footer={<><p className="me-auto self-center text-sm text-ink-soft" role="status">{tr("{0} matching {1}", available, available === 1 ? tr("question") : tr("questions"))}</p><Button type="submit" form="test-form" disabled={!available || !config.types.length}><Play /> {tr("Start test")}</Button></>}>
      <form id="test-form" onSubmit={begin} className="space-y-5">
        <div><p className="mb-2 text-sm font-semibold">{tr("Subjects")}</p><div className="flex flex-wrap gap-2"><Chip active={!config.subjectIds.length} onClick={() => change({ subjectIds: [], chapterIds: [] })}>{tr("All subjects")}</Chip>{subjects.map((s) => <Chip key={s.id} active={config.subjectIds.includes(s.id)} onClick={() => change({ subjectIds: toggle(config.subjectIds, s.id), chapterIds: [] })}><span className="size-2 rounded-full" style={{ background: s.color }} />{nameOf(s)}</Chip>)}</div></div>
        {oneSubject.length > 0 && <div><p className="mb-2 text-sm font-semibold">{tr("Chapters")}</p><div className="flex max-h-48 flex-wrap gap-2 overflow-y-auto"><Chip active={!config.chapterIds.length} onClick={() => change({ chapterIds: [] })}>{tr("Full book")}</Chip>{oneSubject.map((c) => <Chip key={c.id} active={config.chapterIds.includes(c.id)} onClick={() => change({ chapterIds: toggle(config.chapterIds, c.id) })} className="h-auto min-h-9"><Text className="[&.urdu]:leading-[1.9]">{c.title}</Text></Chip>)}</div></div>}
        <div><p className="mb-2 text-sm font-semibold">{tr("Question types")}</p><div className="flex flex-wrap gap-2">{QUESTION_TYPES.map((t) => <Chip key={t} active={config.types.includes(t)} onClick={() => change({ types: toggle(config.types, t) })}>{tr(TYPE_LABELS[t])}</Chip>)}</div></div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Field label={tr("Questions")}><Input type="number" min={1} max={200} required value={config.count} onChange={(e) => change({ count: Number(e.target.value) })} /></Field>
          <Field label={tr("Total marks")}><Input type="number" min={1} max={1000} required value={config.totalMarks} onChange={(e) => change({ totalMarks: Number(e.target.value) })} /></Field>
          <Field label={tr("Difficulty")}><Select value={config.difficulty} onChange={(e) => change({ difficulty: e.target.value as Difficulty | "any" })}><option value="any">{tr("Any")}</option><option value="easy">{tr("Easy")}</option><option value="medium">{tr("Medium")}</option><option value="hard">{tr("Hard")}</option></Select></Field>
          <Field label={tr("Minutes")}><Input type="number" min={1} max={300} disabled={!timed} value={config.minutes || 10} onChange={(e) => change({ minutes: Number(e.target.value) })} /></Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label={tr("Take questions from")}><Select value={config.source} onChange={(e) => change({ source: e.target.value as TestConfig["source"] })}><option value="all">{tr("All questions")}</option><option value="incorrect">{tr("Ones I answered wrong")}</option><option value="important">{tr("Important ones")}</option></Select></Field>
          <Field label={tr("Test name")} hint={tr("Optional")}><Input dir="auto" value={config.title} onChange={(e) => change({ title: e.target.value })} /></Field>
        </div>
        <div><p className="mb-2 text-sm font-semibold">{tr("Mode")}</p><Segmented label={tr("Mode")} value={config.mode} onChange={(mode) => change({ mode })} options={[{ value: "practice", label: tr("Practice") }, { value: "exam", label: tr("Exam") }]} /><p className="mt-2 text-sm text-ink-soft">{config.mode === "practice" ? tr("You can check each answer as you go.") : tr("Answers appear only after you submit.")}</p></div>
        <div className="divide-y rounded-2xl border px-4"><Switch label={tr("Time limit")} hint={tr("The test submits itself when time runs out")} checked={timed} onChange={setTimed} /><Switch label={tr("Shuffle questions")} checked={config.shuffle} onChange={(shuffle) => change({ shuffle })} /></div>
      </form>
    </Dialog>
  );
}
