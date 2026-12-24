import { create } from "zustand";
import type { Question } from "@/types";

interface SelectionStore {
  /** Questions waiting to be placed on a paper. */
  questions: Question[];
  send: (questions: Question[]) => void;
  clear: () => void;
}

export const useSelection = create<SelectionStore>()((set) => ({ questions: [], send: (questions) => set({ questions }), clear: () => set({ questions: [] }) }));
