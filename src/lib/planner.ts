import { addDays, daysBetween } from "@/lib/dates";
import type { Chapter, Exam, PlanTask } from "@/types";

export interface PlanRequest {
  chapters: Chapter[];
  exams: Exam[];
  /** Used for subjects without their own exam date. */
  examDate?: string;
  from: string;
  days: number;
  minutesPerDay: number;
  sessionMinutes: number;
  startTime: string;
  existing: PlanTask[];
}

export type PlannedTask = Omit<PlanTask, "id" | "createdAt">;

export function toMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function toTime(minutes: number): string {
  const safe = Math.min(minutes, 23 * 60 + 59);
  return `${String(Math.floor(safe / 60)).padStart(2, "0")}:${String(safe % 60).padStart(2, "0")}`;
}

const BREAK_MINUTES = 10;
const DEFAULT_HORIZON = 90;

/**
 * Shares sessions between subjects by need: chapters left divided by days until that exam.
 * The square root softens the difference, so an urgent subject leads without pushing the others out.
 */
export function suggestPlan(request: PlanRequest): PlannedTask[] {
  const { chapters, exams, examDate, from, days, minutesPerDay, sessionMinutes, startTime, existing } = request;
  const planned = new Set(existing.filter((t) => !t.done && t.day >= from).map((t) => t.chapterId));
  const queues = new Map<string, Chapter[]>();
  for (const chapter of chapters) {
    if (chapter.completedAt || planned.has(chapter.id)) continue;
    queues.set(chapter.subjectId, [...(queues.get(chapter.subjectId) ?? []), chapter]);
  }
  for (const queue of queues.values()) queue.sort((a, b) => (a.deadline ?? "9").localeCompare(b.deadline ?? "9") || a.order - b.order);

  const revisions = chapters.filter((c) => c.nextRevision && !planned.has(c.id)).sort((a, b) => a.nextRevision!.localeCompare(b.nextRevision!));
  const examFor = (subjectId: string) => exams.filter((e) => e.subjectId === subjectId && e.day >= from).sort((a, b) => a.day.localeCompare(b.day))[0]?.day ?? examDate;
  const stride = new Map<string, number>();
  for (const [subjectId, queue] of queues) {
    const exam = examFor(subjectId);
    const horizon = exam && exam > from ? daysBetween(from, exam) : DEFAULT_HORIZON;
    stride.set(subjectId, 1 / Math.sqrt(queue.length / Math.max(1, horizon)));
  }
  const turn = new Map(stride);

  const result: PlannedTask[] = [];
  for (let offset = 0; offset < days; offset++) {
    const day = addDays(from, offset);
    const sameDay = existing.filter((t) => t.day === day);
    let left = minutesPerDay - sameDay.reduce((sum, t) => sum + t.minutes, 0);
    let clock = Math.max(toMinutes(startTime), ...sameDay.map((t) => toMinutes(t.start) + t.minutes + BREAK_MINUTES));

    const add = (task: Pick<PlannedTask, "title" | "kind" | "subjectId" | "chapterId">, minutes: number) => {
      result.push({ ...task, day, start: toTime(clock), minutes, done: false, suggested: true });
      clock += minutes + BREAK_MINUTES;
      left -= minutes;
    };

    const revisionMinutes = Math.min(20, sessionMinutes);
    while (revisions.length && revisions[0].nextRevision! <= day && left >= revisionMinutes) {
      const chapter = revisions.shift()!;
      add({ title: chapter.title, kind: "revision", subjectId: chapter.subjectId, chapterId: chapter.id }, revisionMinutes);
    }

    while (left >= Math.min(sessionMinutes, 20)) {
      const next = [...turn].filter(([id]) => queues.get(id)?.length).sort((a, b) => a[1] - b[1])[0];
      if (!next) break;
      const chapter = queues.get(next[0])!.shift()!;
      add({ title: chapter.title, kind: "study", subjectId: chapter.subjectId, chapterId: chapter.id }, Math.min(sessionMinutes, left));
      turn.set(next[0], next[1] + stride.get(next[0])!);
    }
  }
  return result;
}
