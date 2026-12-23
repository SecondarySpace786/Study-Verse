import { create } from "zustand";
import type { ID } from "@/types";

interface QuickNote {
  subjectId?: ID;
  bookId?: ID;
  chapterId?: ID;
  page?: number;
}

interface UiStore {
  mobileNav: boolean;
  search: boolean;
  quickNote: QuickNote | null;
  setMobileNav: (open: boolean) => void;
  setSearch: (open: boolean) => void;
  setQuickNote: (note: QuickNote | null) => void;
}

export const useUi = create<UiStore>((set) => ({
  mobileNav: false,
  search: false,
  quickNote: null,
  setMobileNav: (mobileNav) => set({ mobileNav }),
  setSearch: (search) => set({ search }),
  setQuickNote: (quickNote) => set({ quickNote }),
}));
