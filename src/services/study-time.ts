import { dayKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { uid } from "@/lib/utils";
import type { ID, StudyKind } from "@/types";

export interface StudyContext {
  kind: StudyKind;
  subjectId?: ID;
  bookId?: ID;
  chapterId?: ID;
}

const IDLE_MS = 120_000;
const FLUSH_SECONDS = 15;

let context: StudyContext | null = null;
let sessionId = "";
let pending = 0;
let lastActivity = 0;
let lastTick = 0;

function sameContext(a: StudyContext | null, b: StudyContext | null): boolean {
  return a?.kind === b?.kind && a?.subjectId === b?.subjectId && a?.bookId === b?.bookId && a?.chapterId === b?.chapterId;
}

export async function addStudyTime(id: ID, target: StudyContext, seconds: number, completed = false): Promise<void> {
  if (seconds < 1) return;
  const day = dayKey();
  const key = `${id}:${day}`;
  await db.transaction("rw", db.sessions, async () => {
    const existing = await db.sessions.get(key);
    if (existing) await db.sessions.update(key, { seconds: existing.seconds + seconds, completed: completed || existing.completed });
    else await db.sessions.add({ id: key, day, startedAt: Date.now() - seconds * 1000, seconds, completed, ...target });
  });
}

function flush(): void {
  if (!context || pending < 1) return;
  const seconds = pending;
  pending = 0;
  void addStudyTime(sessionId, context, seconds);
}

/** Pages announce what is being studied; the ticker decides whether the time counts. */
export function setStudyContext(next: StudyContext | null): void {
  if (sameContext(context, next)) return;
  flush();
  context = next;
  sessionId = uid();
  lastActivity = Date.now();
}

export function isIdle(): boolean {
  return Date.now() - lastActivity > IDLE_MS;
}

/** Counts a second only while the tab is visible, the student is active and no focus timer is running. */
export function startStudyTicker(isFocusRunning: () => boolean): () => void {
  const markActive = () => {
    lastActivity = Date.now();
  };
  const events = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "scroll"] as const;
  for (const name of events) window.addEventListener(name, markActive, { passive: true, capture: true });
  markActive();
  lastTick = Date.now();

  const timer = setInterval(() => {
    const now = Date.now();
    const slept = now - lastTick > 5000;
    lastTick = now;
    if (!context || slept || document.hidden || isIdle() || isFocusRunning()) return;
    pending += 1;
    if (pending >= FLUSH_SECONDS) flush();
  }, 1000);

  const onHide = () => document.hidden && flush();
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", flush);

  return () => {
    clearInterval(timer);
    flush();
    for (const name of events) window.removeEventListener(name, markActive, { capture: true });
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", flush);
  };
}
