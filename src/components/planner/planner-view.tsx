"use client";

import { DndContext, KeyboardSensor, PointerSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useLiveQuery } from "dexie-react-hooks";
import { CalendarPlus, ChevronLeft, ChevronRight, GraduationCap, GripVertical, Plus, WandSparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { ExamDialog, KIND_LABELS, SuggestDialog, TaskDialog } from "@/components/planner/planner-dialogs";
import { PageHeader, PageSkeleton, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { useChapters, useDisplayLabel, useSubjectMap } from "@/hooks/use-data";
import { addDays, dayKey, dayRange, daysBetween, fromKey, weekStart } from "@/lib/dates";
import { formatDay, formatDuration } from "@/lib/format";
import { db } from "@/lib/db";
import { cn, percent, uid } from "@/lib/utils";
import { toggleTask } from "@/services/chapters";
import { useSettings } from "@/stores/settings";
import type { Exam, PlanTask, Subject } from "@/types";

type View = "day" | "week" | "month";

export function PlannerView() {
  const label = useDisplayLabel();
  const params = useSearchParams();
  const router = useRouter();
  const today = dayKey();
  const subjects = useSubjectMap();
  const settings = useSettings();
  const chapters = useChapters();
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState(today);
  const [task, setTask] = useState<{ value: PlanTask; isNew: boolean }>();
  const [exam, setExam] = useState<{ value: Exam; isNew: boolean } | undefined>(() => (params.get("exam") ? { value: { id: uid(), title: "", day: "", time: "09:00" }, isNew: true } : undefined));
  const [suggest, setSuggest] = useState(!!params.get("suggest"));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }), useSensor(KeyboardSensor));
  const stored = useLiveQuery(async () => ({ tasks: await db.tasks.toArray(), exams: await db.exams.orderBy("day").toArray(), sessions: await db.sessions.where({ day: today }).toArray() }), [today]);
  if (!stored || !chapters) return <PageSkeleton />;

  const monthStart = `${anchor.slice(0, 7)}-01`;
  const start = view === "day" ? anchor : view === "week" ? weekStart(anchor) : weekStart(monthStart);
  const days = dayRange(start, addDays(start, view === "day" ? 0 : view === "week" ? 6 : 41));
  const byDay = (day: string) => stored.tasks.filter((t) => t.day === day).sort((a, b) => a.start.localeCompare(b.start));
  const missed = stored.tasks.filter((t) => t.day < today && !t.done);
  const dayTasks = byDay(today);
  const studied = stored.sessions.reduce((sum, s) => sum + s.seconds, 0);
  const deadlines = chapters.filter((c) => c.deadline && !c.completedAt);
  const upcoming = stored.exams.filter((e) => e.day >= today);

  const shift = (step: number) => {
    if (view !== "month") return setAnchor(addDays(anchor, step * (view === "day" ? 1 : 7)));
    const date = fromKey(monthStart);
    date.setMonth(date.getMonth() + step);
    setAnchor(dayKey(date));
  };
  const add = (day: string) => setTask({ value: { id: uid(), day, start: settings.studyStart, minutes: settings.sessionMinutes, title: "", kind: "study", done: false, suggested: false, createdAt: Date.now() }, isNew: true });
  const edit = (value: PlanTask) => setTask({ value, isNew: false });
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    const moved = stored.tasks.find((t) => t.id === active.id);
    if (!over || !moved || moved.day === over.id) return;
    void db.tasks.update(moved.id, { day: String(over.id), suggested: false });
    toast.success(tr("Moved to {0}", formatDay(String(over.id), { weekday: "long" })));
  };
  const moveMissed = async () => {
    await db.tasks.bulkUpdate(missed.map((t) => ({ key: t.id, changes: { day: today, suggested: false } })));
    toast.success(tr("{0} moved to today", missed.length));
  };
  const closeLink = () => (params.size ? router.replace("/planner") : undefined);
  const heading = view === "day" ? formatDay(anchor, { weekday: "long", day: "numeric", month: "long" }) : view === "month" ? formatDay(anchor, { month: "long", year: "numeric" }) : tr("{0} to {1}", formatDay(days[0]), formatDay(days[6]));

  return (
    <>
      <PageHeader title={tr("Study Planner")}><Button variant="soft" onClick={() => setExam({ value: { id: uid(), title: "", day: "", time: "09:00" }, isNew: true })}><GraduationCap /> {tr("Add exam")}</Button><Button variant="soft" onClick={() => setSuggest(true)}><WandSparkles /> {tr("Suggest timetable")}</Button><Button onClick={() => add(view === "day" ? anchor : today)}><Plus /> {tr("Add session")}</Button></PageHeader>
      <div className="mb-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <section className="card p-4"><h2 className="font-bold">{tr("Today’s goal")}</h2><p className="mb-2 text-sm text-ink-soft">{tr("{0} of {1}, {2} of {3} sessions done", formatDuration(studied), formatDuration(settings.dailyGoalMinutes * 60), dayTasks.filter((t) => t.done).length, dayTasks.length)}</p><ProgressBar label={tr("Daily goal")} value={Math.min(100, percent(studied, settings.dailyGoalMinutes * 60))} /></section>
        <section className="card p-4 xl:col-span-2"><h2 className="mb-2 font-bold">{tr("Exam countdown")}</h2>{upcoming.length ? <ul className="scroll-thin flex gap-2 overflow-x-auto pb-1">{upcoming.map((e) => <li key={e.id} className="shrink-0"><button type="button" onClick={() => setExam({ value: e, isNew: false })} className="flex items-center gap-2.5 rounded-xl border px-3 py-1.5 text-start hover:bg-muted"><span className="h-8 w-1 rounded-full" style={{ background: subjects.get(e.subjectId ?? "")?.color ?? "var(--accent)" }} /><span><span className="block text-sm font-semibold">{label(e.title)}</span><span className="text-xs text-ink-soft">{daysBetween(today, e.day) || tr("Today")}{daysBetween(today, e.day) ? tr(" days") : ""}, {formatDay(e.day)}</span></span></button></li>)}</ul> : <p className="text-sm text-ink-soft">{tr("Add your date sheet and the timetable will favour the nearest exams.")}</p>}</section>
      </div>
      {missed.length > 0 && <div className="mb-5 flex flex-wrap items-center gap-3 rounded-2xl border border-gold bg-gold/10 p-4"><p className="min-w-0 flex-1 font-medium">{tr("{0} missed {1} from earlier days", missed.length, missed.length === 1 ? tr("session") : tr("sessions"))}</p><Button size="sm" onClick={() => void moveMissed()}>{tr("Move to today")}</Button><Button size="sm" variant="ghost" onClick={() => { void db.tasks.bulkDelete(missed.map((t) => t.id)); toast.success(tr("Missed sessions cleared"), { action: { label: tr("Undo"), onClick: () => void db.tasks.bulkPut(missed) } }); }}>{tr("Clear them")}</Button></div>}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button variant="outline" size="icon-sm" aria-label={tr("Previous")} onClick={() => shift(-1)}><ChevronLeft className="rtl:rotate-180" /></Button><Button variant="outline" size="sm" onClick={() => setAnchor(today)}>{tr("Today")}</Button><Button variant="outline" size="icon-sm" aria-label={tr("Next")} onClick={() => shift(1)}><ChevronRight className="rtl:rotate-180" /></Button>
        <h2 className="me-auto ms-2 text-lg font-bold">{heading}</h2>
        <Segmented label={tr("Calendar view")} value={view} onChange={setView} options={[{ value: "day", label: tr("Day") }, { value: "week", label: tr("Week") }, { value: "month", label: tr("Month") }]} />
      </div>
      <DndContext id="planner" sensors={sensors} onDragEnd={onDragEnd}>
        <div className={cn("grid gap-3", view === "week" && "sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7", view === "month" && "grid-cols-7 gap-1 sm:gap-2")}>
          {days.map((day) => {
            const tasks = byDay(day);
            const marks = [...stored.exams.filter((e) => e.day === day).map((e) => ({ id: e.id, text: label(e.title), tone: "bg-accent text-accent-ink" })), ...deadlines.filter((c) => c.deadline === day).map((c) => ({ id: c.id, text: `Finish: ${c.title}`, tone: "bg-gold/25" }))];
            if (view === "month") return <MonthCell key={day} day={day} dim={day.slice(0, 7) !== anchor.slice(0, 7)} tasks={tasks} marks={marks.length} subjects={subjects} onOpen={() => { setAnchor(day); setView("day"); }} />;
            return (
              <DayColumn key={day} day={day} today={day === today} single={view === "day"} onAdd={() => add(day)}>
                {marks.map((m) => <p key={m.id} dir="auto" className={cn("rounded-lg px-2.5 py-1.5 text-xs font-semibold", m.tone)}>{m.text}</p>)}
                {tasks.map((t) => <TaskCard key={t.id} task={t} subject={subjects.get(t.subjectId ?? "")} onEdit={() => edit(t)} />)}
              </DayColumn>
            );
          })}
        </div>
      </DndContext>
      {task && <TaskDialog key={task.value.id} task={task.value} isNew={task.isNew} onClose={() => setTask(undefined)} />}
      {exam && <ExamDialog key={exam.value.id} exam={exam.value} isNew={exam.isNew} onClose={() => { setExam(undefined); closeLink(); }} />}
      {suggest && <SuggestDialog onClose={() => { setSuggest(false); closeLink(); }} />}
    </>
  );
}

function DayColumn({ day, today, single, onAdd, children }: { day: string; today: boolean; single: boolean; onAdd: () => void; children: React.ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: day });
  return (
    <section ref={setNodeRef} aria-label={formatDay(day, { weekday: "long", day: "numeric", month: "long" })} className={cn("flex flex-col gap-2 rounded-2xl border bg-surface p-2.5 transition", single ? "min-h-72" : "min-h-32 xl:min-h-80", today && "border-accent", isOver && "bg-accent/8 ring-2 ring-accent")}>
      <header className="flex items-center justify-between px-1"><h3 className={cn("text-sm font-bold", today && "text-accent-text")}>{formatDay(day, { weekday: "short", day: "numeric" })}</h3><Button variant="ghost" size="icon-sm" aria-label={tr("Add a session on {0}", formatDay(day))} onClick={onAdd}><CalendarPlus /></Button></header>
      {children}
    </section>
  );
}

function TaskCard({ task, subject, onEdit }: { task: PlanTask; subject?: Subject; onEdit: () => void }) {
  const label = useDisplayLabel();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: task.id });
  return (
    <article ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), borderInlineStartColor: subject?.color ?? "var(--ink-faint)" }} className={cn("rounded-xl border border-s-4 bg-raised p-2", isDragging && "relative z-20 shadow-lift")}>
      <div className="flex items-center gap-1.5">
        <input type="checkbox" aria-label={tr("Done: {0}", label(task.title))} className="size-4.5 shrink-0 accent-(--accent)" checked={task.done} onChange={(e) => void toggleTask(task.id, e.target.checked)} />
        <span className="text-xs font-semibold tabular-nums text-ink-soft">{task.start}</span>
        <button type="button" aria-label={tr("Move {0}", label(task.title))} className="-me-1 ms-auto grid h-8 w-6 shrink-0 cursor-grab touch-none place-items-center rounded text-ink-faint hover:text-ink" {...attributes} {...listeners}><GripVertical className="size-4" /></button>
      </div>
      <button type="button" onClick={onEdit} className="block w-full text-start">
        <Text className={cn("line-clamp-3 text-sm font-semibold", task.done && "text-ink-faint line-through")}>{label(task.title)}</Text>
        <span className="mt-0.5 block text-xs text-ink-soft">{tr("{0}, {1} min", tr(KIND_LABELS[task.kind]), task.minutes)}</span>
      </button>
    </article>
  );
}

function MonthCell({ day, dim, tasks, marks, subjects, onOpen }: { day: string; dim: boolean; tasks: PlanTask[]; marks: number; subjects: Map<string, Subject>; onOpen: () => void }) {
  const label = useDisplayLabel();
  return (
    <button type="button" onClick={onOpen} aria-label={tr("{0}: {1} sessions", formatDay(day, { day: "numeric", month: "long" }), tasks.length)} className={cn("flex min-h-16 min-w-0 flex-col items-start rounded-xl border bg-surface p-1.5 text-start transition hover:border-accent sm:min-h-24 sm:p-2", dim && "opacity-45", day === dayKey() && "border-accent")}>
      <span className="flex w-full justify-between text-sm font-bold tabular-nums">{Number(day.slice(8))}{marks > 0 && <GraduationCap className="size-4 text-accent-text" />}</span>
      <span className="mt-1 flex flex-wrap gap-1 sm:hidden">{tasks.slice(0, 6).map((t) => <span key={t.id} className="size-1.5 rounded-full" style={{ background: subjects.get(t.subjectId ?? "")?.color ?? "var(--ink-faint)" }} />)}</span>
      <span className="mt-1 hidden w-full space-y-1 sm:block">{tasks.slice(0, 2).map((t) => <span key={t.id} dir="auto" className={cn("block truncate border-s-3 ps-1.5 text-xs", t.done && "line-through opacity-60")} style={{ borderColor: subjects.get(t.subjectId ?? "")?.color }}>{label(t.title)}</span>)}{tasks.length > 2 && <span className="text-xs text-ink-soft">{tr("{0} more", tasks.length - 2)}</span>}</span>
    </button>
  );
}
