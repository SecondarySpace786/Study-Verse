import { addDays, dayKey } from "@/lib/dates";
import type { Chapter, Flashcard } from "@/types";

export type Grade = "again" | "hard" | "good" | "easy";
type Schedule = Pick<Flashcard, "ease" | "interval" | "reps" | "due" | "learned">;

const EASE_CHANGE: Record<Grade, number> = { again: -0.2, hard: -0.15, good: 0, easy: 0.15 };
const LEARNED_DAYS = 21;

/** SM-2 style schedule. */
export function reviewCard(card: Schedule, grade: Grade, today = dayKey()): Schedule {
  const ease = Math.max(1.3, card.ease + EASE_CHANGE[grade]);
  if (grade === "again") return { ease, interval: 0, reps: 0, due: today, learned: false };
  const reps = card.reps + 1;
  const base = reps === 1 ? 1 : reps === 2 ? 3 : Math.max(1, card.interval) * (grade === "hard" ? 1.2 : ease);
  const interval = Math.round(grade === "easy" ? Math.max(base * 1.3, card.interval + 2) : base);
  return { ease, interval, reps, due: addDays(today, interval), learned: interval >= LEARNED_DAYS };
}

export const REVISION_INTERVALS = [1, 3, 7, 15, 30];

export function scheduleRevision(chapter: Pick<Chapter, "revisionStep">, confident: boolean, today = dayKey()) {
  const step = confident ? Math.min(chapter.revisionStep + 1, REVISION_INTERVALS.length) : 0;
  return {
    revisionStep: step,
    nextRevision: addDays(today, REVISION_INTERVALS[Math.min(step, REVISION_INTERVALS.length - 1)]),
    lastRevisedAt: Date.now(),
    status: (step >= REVISION_INTERVALS.length ? "fully-prepared" : confident ? "completed" : "needs-revision") as Chapter["status"],
  };
}
