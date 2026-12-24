import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ProfileState } from "@/lib/profile";

interface ProfileStore extends ProfileState {
  problem: string;
  set: (changes: Partial<ProfileState & { problem: string }>) => void;
  reset: () => void;
}

const SIGNED_OUT = { userId: "", email: "", google: { name: "", avatar: "" }, row: null, problem: "" };

/** Cached so the right name shows offline. It is emptied on logout. */
export const useProfileStore = create<ProfileStore>()(
  persist(
    (set) => ({
      ...SIGNED_OUT,
      set: (changes) => set(changes),
      reset: () => set(SIGNED_OUT),
    }),
    // The workspace names the account's key before loading it.
    { name: "studyverse-profile", skipHydration: true },
  ),
);
