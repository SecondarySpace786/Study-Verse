"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Trash2, WandSparkles, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { nameOf, tr } from "@/lib/i18n";
import { EmptyState } from "@/components/shared/bits";
import { TargetPicker } from "@/components/shared/target-picker";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/fields";
import { useChapterMap, useStudyData, useSubjectMap } from "@/hooks/use-data";
import { dayKey } from "@/lib/dates";
import { formatDay } from "@/lib/format";
import { db } from "@/lib/db";
import { suggestPlan, type PlannedTask } from "@/lib/planner";
import { activeChapters } from "@/lib/stats";
import { groupBy, uid } from "@/lib/utils";
import { useSettings } from "@/stores/settings";
import type { Exam, PlanTask, TaskKind } from "@/types";

export const KIND_LABELS: Record<TaskKind, string> = { study: "Read", revision: "Revise", exercise: "Exercise", test: "Test", custom: "Other" };

export function TaskDialog({ task, isNew, onClose }: { task: PlanTask; isNew: boolean; onClose: () => void }) {
  const chapters = useChapterMap();
  const subjects = useSubjectMap();
  const [draft, setDraft] = useState(task);
  const change = (changes: Partial<PlanTask>) => setDraft((d) => ({ ...d, ...changes }));
  const subject = subjects.get(draft.subjectId ?? "");
  const auto = chapters.get(draft.chapterId ?? "")?.title ?? (subject ? nameOf(subject) : "");
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const title = draft.title.trim() || auto;
    if (!title) return void toast.error(tr("Name the session or choose a subject."));
    await db.tasks.put({ ...draft, title });
    toast.success(isNew ? tr("Session added") : tr("Session saved"));
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={isNew ? tr("Add a session") : tr("Edit session")} footer={<>{!isNew && <Button variant="ghost" className="me-auto text-bad" onClick={() => { void db.tasks.delete(task.id); toast.success(tr("Session deleted"), { action: { label: tr("Undo"), onClick: () => void db.tasks.put(task) } }); onClose(); }}><Trash2 /> {tr("Delete")}</Button>}<Button variant="soft" onClick={onClose}>{tr("Cancel")}</Button><Button type="submit" form="task-form">{isNew ? tr("Add session") : tr("Save session")}</Button></>}>
      <form id="task-form" onSubmit={save} className="grid grid-cols-2 gap-4">
        <TargetPicker value={draft} onChange={(t) => change({ subjectId: t.subjectId, chapterId: t.chapterId, title: "" })} />
        <Field label={tr("Title")} className="col-span-2"><Input dir="auto" placeholder={auto || tr("What will you study?")} value={draft.title} onChange={(e) => change({ title: e.target.value })} /></Field>
        <Field label={tr("Day")}><Input type="date" required value={draft.day} onChange={(e) => change({ day: e.target.value })} /></Field>
        <Field label={tr("Starts at")}><Input type="time" required value={draft.start} onChange={(e) => change({ start: e.target.value })} /></Field>
        <Field label={tr("Minutes")}><Input type="number" required min={5} max={480} step={5} value={draft.minutes} onChange={(e) => change({ minutes: Number(e.target.value) })} /></Field>
        <Field label={tr("Type")}><Select value={draft.kind} onChange={(e) => change({ kind: e.target.value as TaskKind })}>{Object.entries(KIND_LABELS).map(([k, label]) => <option key={k} value={k}>{tr(label)}</option>)}</Select></Field>
      </form>
    </Dialog>
  );
}

export function ExamDialog({ exam, isNew, onClose }: { exam: Exam; isNew: boolean; onClose: () => void }) {
  const subjects = useSubjectMap();
  const [draft, setDraft] = useState(exam);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    const subject = subjects.get(draft.subjectId ?? "");
    const title = draft.title.trim() || (subject && nameOf(subject));
    if (!title) return void toast.error(tr("Name the exam or choose a subject."));
    await db.exams.put({ ...draft, title });
    toast.success(tr("Exam date saved"));
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={isNew ? tr("Add an exam") : tr("Edit exam")} footer={<>{!isNew && <Button variant="ghost" className="me-auto text-bad" onClick={() => { void db.exams.delete(exam.id); toast.success(tr("Exam deleted"), { action: { label: tr("Undo"), onClick: () => void db.exams.put(exam) } }); onClose(); }}><Trash2 /> {tr("Delete")}</Button>}<Button variant="soft" onClick={onClose}>{tr("Cancel")}</Button><Button type="submit" form="exam-form">{tr("Save exam")}</Button></>}>
      <form id="exam-form" onSubmit={save} className="grid grid-cols-2 gap-4">
        <Field label={tr("Subject")} className="col-span-2"><Select value={draft.subjectId ?? ""} onChange={(e) => setDraft({ ...draft, subjectId: e.target.value || undefined })}><option value="">{tr("No subject")}</option>{[...subjects.values()].map((s) => <option key={s.id} value={s.id}>{nameOf(s)}</option>)}</Select></Field>
        <Field label={tr("Title")} className="col-span-2"><Input dir="auto" placeholder={tr("Annual exam")} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
        <Field label={tr("Date")}><Input type="date" required value={draft.day} onChange={(e) => setDraft({ ...draft, day: e.target.value })} /></Field>
        <Field label={tr("Time")}><Input type="time" value={draft.time} onChange={(e) => setDraft({ ...draft, time: e.target.value })} /></Field>
      </form>
    </Dialog>
  );
}

export function SuggestDialog({ onClose }: { onClose: () => void }) {
  const data = useStudyData();
  const subjects = useSubjectMap();
  const stored = useLiveQuery(async () => ({ tasks: await db.tasks.toArray(), exams: await db.exams.toArray() }), []);
  const { dailyGoalMinutes, sessionMinutes, studyStart, examDate, set } = useSettings();
  const [days, setDays] = useState(7);
  const [removed, setRemoved] = useState<string[]>([]);
  const today = dayKey();
  const plan = useMemo(() => {
    if (!data || !stored) return undefined;
    return suggestPlan({ chapters: activeChapters(data), exams: stored.exams, examDate: examDate || undefined, from: today, days, minutesPerDay: dailyGoalMinutes, sessionMinutes, startTime: studyStart, existing: stored.tasks.filter((t) => !(t.suggested && !t.done && t.day >= today)) });
  }, [data, stored, examDate, days, dailyGoalMinutes, sessionMinutes, studyStart, today]);
  const keyOf = (t: PlannedTask) => `${t.day}-${t.start}-${t.chapterId}`;
  const kept = plan?.filter((t) => !removed.includes(keyOf(t))) ?? [];

  const save = async () => {
    await db.transaction("rw", db.tasks, async () => {
      await db.tasks.where("day").aboveOrEqual(today).filter((t) => t.suggested && !t.done).delete();
      await db.tasks.bulkAdd(kept.map((t) => ({ ...t, id: uid(), createdAt: Date.now() })));
    });
    toast.success(tr("{0} sessions planned", kept.length));
    onClose();
  };
  const number = (value: string, min: number, max: number) => Math.min(max, Math.max(min, Number(value) || min));

  return (
    <Dialog open wide onOpenChange={(open) => !open && onClose()} title={tr("Suggest a timetable")} description={tr("Shares unfinished chapters between subjects, with nearer exams first. Sessions you added yourself stay where they are.")} footer={<><Button variant="soft" onClick={onClose}>{tr("Cancel")}</Button><Button disabled={!kept.length} onClick={() => void save()}><WandSparkles /> {tr("Use this plan")}</Button></>}>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label={tr("Plan for")}><Select value={days} onChange={(e) => setDays(Number(e.target.value))}><option value={7}>{tr("1 week")}</option><option value={14}>{tr("2 weeks")}</option><option value={30}>{tr("30 days")}</option></Select></Field>
        <Field label={tr("Minutes a day")}><Input type="number" min={20} max={720} step={10} defaultValue={dailyGoalMinutes} onBlur={(e) => set({ dailyGoalMinutes: number(e.target.value, 20, 720) })} /></Field>
        <Field label={tr("Session length")}><Input type="number" min={15} max={180} step={5} defaultValue={sessionMinutes} onBlur={(e) => set({ sessionMinutes: number(e.target.value, 15, 180) })} /></Field>
        <Field label={tr("Start at")}><Input type="time" value={studyStart} onChange={(e) => e.target.value && set({ studyStart: e.target.value })} /></Field>
      </div>
      {plan && !plan.length && <EmptyState compact icon={WandSparkles} title={tr("Nothing left to plan")} body={tr("Every chapter is finished or your days are already full.")} />}
      <div className="space-y-4">
        {Object.entries(groupBy(kept, (t) => t.day)).map(([day, tasks]) => (
          <section key={day}><h3 className="mb-1.5 text-sm font-bold">{formatDay(day, { weekday: "long", day: "numeric", month: "short" })}</h3><ul className="divide-y rounded-2xl border">{tasks.map((t) => <li key={keyOf(t)} className="flex items-center gap-3 px-3 py-1.5 text-sm"><span className="h-6 w-1 rounded-full" style={{ background: subjects.get(t.subjectId ?? "")?.color }} /><span className="w-12 tabular-nums text-ink-soft">{t.start}</span><bdi className="min-w-0 flex-1 truncate font-medium">{t.title}</bdi><span className="text-ink-soft">{tr("{0}, {1} min", tr(KIND_LABELS[t.kind]), t.minutes)}</span><Button variant="ghost" size="icon-sm" aria-label={tr("Remove {0}", t.title)} onClick={() => setRemoved([...removed, keyOf(t)])}><X /></Button></li>)}</ul></section>
        ))}
      </div>
    </Dialog>
  );
}
