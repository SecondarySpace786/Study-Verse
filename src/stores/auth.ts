import { create } from "zustand";

/** `checking` and `leaving` hide every page. */
export type AuthStatus = "checking" | "restoring" | "out" | "in" | "leaving" | "blocked";

interface AuthStore {
  status: AuthStatus;
  userId: string;
  /** Set when the session came from a password reset link. */
  recovery: boolean;
  set: (changes: Partial<Pick<AuthStore, "status" | "userId" | "recovery">>) => void;
}

export const useAuth = create<AuthStore>()((set) => ({ status: "checking", userId: "", recovery: false, set: (changes) => set(changes) }));
