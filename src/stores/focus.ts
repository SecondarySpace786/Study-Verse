import { create } from "zustand";
import { uid } from "@/lib/utils";
import { addStudyTime } from "@/services/study-time";
import { useSettings } from "@/stores/settings";
import type { ID } from "@/types";

export type FocusPhase = "focus" | "short" | "long";
export interface FocusSummary {
  seconds: number;
  subjectId?: ID;
  chapterId?: ID;
}

interface FocusStore {
  phase: FocusPhase;
  running: boolean;
  remaining: number;
  total: number;
  rounds: number;
  subjectId?: ID;
  chapterId?: ID;
  sessionId: string;
  unsaved: number;
  lastTick: number;
  elapsed: number;
  summary: FocusSummary | null;
  setTarget: (subjectId?: ID, chapterId?: ID) => void;
  setPhase: (phase: FocusPhase) => void;
  start: () => void;
  pause: () => void;
  reset: () => void;
  finishEarly: () => void;
  closeSummary: () => void;
  tick: (now: number) => FocusPhase | null;
}

/** A gap longer than this means the computer slept, so the time is not counted. */
const MAX_GAP_SECONDS = 90;
const SAVE_EVERY = 15;

export function phaseSeconds(phase: FocusPhase): number {
  const { focusMinutes, shortBreak, longBreak } = useSettings.getState();
  return { focus: focusMinutes, short: shortBreak, long: longBreak }[phase] * 60;
}

export const useFocus = create<FocusStore>((set, get) => {
  const save = (completed = false) => {
    const { unsaved, sessionId, subjectId, chapterId, phase } = get();
    if (phase === "focus" && (unsaved > 0 || completed)) void addStudyTime(sessionId, { kind: "focus", subjectId, chapterId }, unsaved, completed);
    set({ unsaved: 0 });
  };
  const complete = (): void => {
    save(true);
    const { elapsed, subjectId, chapterId } = get();
    set({ running: false, summary: { seconds: elapsed, subjectId, chapterId } });
  };

  return {
    phase: "focus",
    running: false,
    remaining: 25 * 60,
    total: 25 * 60,
    rounds: 0,
    sessionId: "",
    unsaved: 0,
    lastTick: 0,
    elapsed: 0,
    summary: null,
    setTarget: (subjectId, chapterId) => {
      save();
      set({ subjectId, chapterId, sessionId: uid() });
    },
    setPhase: (phase) => {
      save();
      const total = phaseSeconds(phase);
      set({ phase, total, remaining: total, running: false, elapsed: 0, sessionId: uid() });
    },
    start: () => set((state) => ({ running: true, lastTick: Date.now(), sessionId: state.sessionId || uid() })),
    pause: () => {
      save();
      set({ running: false });
    },
    reset: () => get().setPhase(get().phase),
    finishEarly: () => {
      complete();
      const { phase, summary } = get();
      get().setPhase(phase);
      set({ summary });
    },
    closeSummary: () => set({ summary: null }),
    tick: (now) => {
      const state = get();
      if (!state.running) return null;
      const gap = Math.floor((now - state.lastTick) / 1000);
      if (gap < 1) return null;
      if (gap > MAX_GAP_SECONDS) {
        set({ lastTick: now });
        return null;
      }
      const step = Math.min(gap, state.remaining);
      set({ remaining: state.remaining - step, elapsed: state.elapsed + step, unsaved: state.unsaved + step, lastTick: state.lastTick + gap * 1000 });
      if (get().unsaved >= SAVE_EVERY) save();
      if (get().remaining > 0) return null;

      const finished = state.phase;
      if (finished === "focus") {
        complete();
        const { summary, rounds } = get();
        get().setPhase((rounds + 1) % 4 === 0 ? "long" : "short");
        set({ rounds: rounds + 1, summary });
      } else get().setPhase("focus");
      return finished;
    },
  };
});
