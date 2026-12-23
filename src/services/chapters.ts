import { addDays, dayKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { REVISION_INTERVALS, scheduleRevision } from "@/lib/srs";
import type { Chapter, PrepStatus } from "@/types";

export async function setCompleted(chapter: Chapter, done: boolean): Promise<void> {
  await db.transaction("rw", db.chapters, db.tasks, async () => {
    await db.chapters.update(
      chapter.id,
      done
        ? { completedAt: Date.now(), status: "completed", nextRevision: addDays(dayKey(), REVISION_INTERVALS[0]) }
        : { completedAt: undefined, status: "in-progress", nextRevision: undefined, revisionStep: 0 },
    );
    if (done) await db.tasks.where({ chapterId: chapter.id }).filter((t) => t.kind === "study").modify({ done: true });
  });
}

export async function setStatus(chapter: Chapter, status: PrepStatus): Promise<void> {
  const finished = status === "completed" || status === "fully-prepared";
  if (finished && !chapter.completedAt) await setCompleted(chapter, true);
  if (status === "not-started" && chapter.completedAt) await setCompleted(chapter, false);
  await db.chapters.update(chapter.id, { status, ...(status === "needs-revision" || status === "difficult" ? { nextRevision: dayKey() } : {}) });
}

export async function reviseChapter(chapter: Chapter, confident: boolean): Promise<void> {
  await db.transaction("rw", db.chapters, db.tasks, async () => {
    await db.chapters.update(chapter.id, scheduleRevision(chapter, confident));
    await db.tasks.where({ chapterId: chapter.id }).filter((t) => t.kind === "revision" && t.day <= dayKey()).modify({ done: true });
  });
}

export async function toggleTask(id: string, done: boolean): Promise<void> {
  await db.tasks.update(id, { done });
}
