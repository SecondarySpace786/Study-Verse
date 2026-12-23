import { create } from "zustand";
import { persist } from "zustand/middleware";
import { addDays, dayKey } from "@/lib/dates";

export interface Settings {
  name: string;
  photo: string;
  klass: string;
  board: string;
  session: string;
  examDate: string;
  language: "en" | "ur";
  accent: string;
  fontScale: number;
  urduFont: "nastaliq" | "naskh";
  sidebarCollapsed: boolean;
  zoom: "width" | "page" | number;
  readerLayout: "scroll" | "single" | "double";
  readerTheme: "normal" | "night" | "comfort";
  autoProgress: boolean;
  dailyGoalMinutes: number;
  studyStart: string;
  sessionMinutes: number;
  remindStudy: boolean;
  remindExams: boolean;
  remindRevision: boolean;
  remindFocus: boolean;
  focusSound: boolean;
  focusMinutes: number;
  shortBreak: number;
  longBreak: number;
  libraryView: "grid" | "list";
  lastBackup: number;
}

export const DEFAULT_SETTINGS: Settings = {
  name: "",
  photo: "",
  klass: "11th Class (FA Part 1)",
  board: "Punjab Board",
  session: "2026–27",
  examDate: "",
  language: "en",
  accent: "#4b3fd1",
  fontScale: 1,
  urduFont: "nastaliq",
  sidebarCollapsed: false,
  zoom: "width",
  readerLayout: "scroll",
  readerTheme: "normal",
  autoProgress: true,
  dailyGoalMinutes: 120,
  studyStart: "16:00",
  sessionMinutes: 45,
  remindStudy: false,
  remindExams: true,
  remindRevision: true,
  remindFocus: true,
  focusSound: true,
  focusMinutes: 25,
  shortBreak: 5,
  longBreak: 15,
  libraryView: "grid",
  lastBackup: 0,
};

interface SettingsStore extends Settings {
  set: (changes: Partial<Settings>) => void;
  reset: () => void;
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (changes) => set(changes),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    { name: "studyverse-settings", skipHydration: true },
  ),
);

export function currentSettings(): Settings {
  const state = useSettings.getState();
  return Object.fromEntries(Object.keys(DEFAULT_SETTINGS).map((key) => [key, state[key as keyof Settings]])) as unknown as Settings;
}

/** Accepts only known keys whose type matches, so a damaged backup cannot break the app. */
export function cleanSettings(input: unknown): Partial<Settings> {
  if (!input || typeof input !== "object") return {};
  const source = input as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const [key, fallback] of Object.entries(DEFAULT_SETTINGS)) {
    const value = source[key];
    if (typeof value === typeof fallback || (key === "zoom" && typeof value === "number")) result[key] = value;
  }
  return result as Partial<Settings>;
}

export function daysUntilExam(examDate: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(examDate)) return null;
  const today = dayKey();
  if (examDate < today) return null;
  let days = 0;
  for (let day = today; day < examDate && days < 3650; day = addDays(day, 1)) days++;
  return days;
}
