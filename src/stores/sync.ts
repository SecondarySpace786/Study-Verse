import { create } from "zustand";
import { IDLE_REPORT, type SyncReport } from "@/lib/sync/types";

interface SyncStore extends SyncReport {
  email: string | null;
  set: (changes: Partial<SyncReport & { email: string | null }>) => void;
  reset: () => void;
}

export const useSync = create<SyncStore>()((set) => ({ ...IDLE_REPORT, email: null, set: (changes) => set(changes), reset: () => set(IDLE_REPORT) }));
