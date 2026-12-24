import { create } from "zustand";
import type { Question } from "@/types";

interface TutorStore {
  open: boolean;
  draft: string;
  question?: Question;
  set: (changes: Partial<Pick<TutorStore, "open" | "draft" | "question">>) => void;
}

export const useTutor = create<TutorStore>()((set) => ({ open: false, draft: "", set: (changes) => set(changes) }));

export function askTutor(question: Question): void {
  useTutor.getState().set({ open: true, question, draft: "Explain this question in easy Urdu, then give an exam answer." });
}
