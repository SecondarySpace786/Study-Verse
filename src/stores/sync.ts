import { create } from "zustand";
import type { SyncState } from "@/lib/sync/types";

interface SyncStore {
  state: SyncState;
  email: string | null;
  problem: string;
  set: (changes: Partial<Pick<SyncStore, "state" | "email" | "problem">>) => void;
}

export const useSync = create<SyncStore>()((set) => ({ state: "off", email: null, problem: "", set: (changes) => set(changes) }));
