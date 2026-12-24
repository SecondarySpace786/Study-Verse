import type { Session } from "@supabase/supabase-js";
import { db } from "@/lib/db";
import { seedDatabase } from "@/services/seed";
import { supabase } from "@/services/supabase";
import { flushSync, startSync, stopSync } from "@/services/sync/current";
import { importTextbookQuestions } from "@/services/textbook-questions";
import { openWorkspace, removeWorkspace } from "@/services/workspace";
import { useAuth } from "@/stores/auth";
import { useSync } from "@/stores/sync";

const ACCOUNT = "studyverse-account";
/** How long a new device waits for the account's progress before opening anyway. */
const RESTORE_TIMEOUT = 25_000;

const storedTokenKeys = () => Object.keys(localStorage).filter((key) => /^sb-.*-auth-token/.test(key));

/** Hides the app at once and reloads it, which drops every bit of the previous account from memory. */
function restart(path: string): void {
  useAuth.getState().set({ status: "checking" });
  stopSync();
  location.replace(path);
}

async function open(userId: string, email: string): Promise<void> {
  const set = useAuth.getState().set;
  set({ userId, status: "checking" });
  try {
    const database = await openWorkspace(userId, email);
    await seedDatabase(database);
    await importTextbookQuestions(database);
    useSync.getState().set({ email });
    localStorage.setItem(ACCOUNT, JSON.stringify({ userId, email }));
    const firstTime = !(await database.meta.get("syncOwner"));
    if (firstTime) set({ status: "restoring" });
    const synced = startSync(userId);
    if (firstTime) await Promise.race([synced, new Promise((resolve) => setTimeout(resolve, RESTORE_TIMEOUT))]);
    set({ status: "in" });
  } catch (error) {
    console.error("StudyVerse could not open its database.", error);
    set({ status: "blocked" });
  }
}

/** The last account, when Supabase kept its session but could not be reached to renew it. */
function offlineAccount(): { userId: string; email: string } | null {
  try {
    return storedTokenKeys().length ? JSON.parse(localStorage.getItem(ACCOUNT) ?? "null") : null;
  } catch {
    return null;
  }
}

async function apply(session: Session | null): Promise<void> {
  const { status, userId, set } = useAuth.getState();
  if (status === "leaving") return;
  if (session) {
    if (!userId) return open(session.user.id, session.user.email ?? "");
    // Another tab signed in as someone else.
    if (userId !== session.user.id) restart("/dashboard");
    return;
  }
  const offline = offlineAccount();
  if (offline) {
    if (!userId) await open(offline.userId, offline.email);
    return;
  }
  if (userId) return restart("/login");
  set({ status: "out" });
}

/** Rejects a session the server no longer accepts, such as one signed out from another device. */
async function verify(): Promise<void> {
  const { error } = await supabase().auth.getUser();
  if (error && (error.status === 401 || error.status === 403)) await supabase().auth.signOut({ scope: "local" });
}

export function watchSession(): () => void {
  const { data } = supabase().auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") useAuth.getState().set({ recovery: true });
    // Supabase calls must not run inside the auth callback itself.
    setTimeout(() => {
      void apply(session);
      if (session && event === "INITIAL_SESSION") void verify();
    });
  });
  return () => data.subscription.unsubscribe();
}

/**
 * Uploads what is left, signs out and removes the account's copy from this device.
 * If something cannot be uploaded it stays on the device, readable only after this account signs in again.
 */
export async function signOutAccount(keepPending: (waiting: number) => Promise<boolean>): Promise<void> {
  const { status, userId, set } = useAuth.getState();
  if (status !== "in") return;
  set({ status: "leaving" });
  const database = db;
  const clean = await flushSync();
  if (!clean && !(await keepPending(await database.outbox.count()))) return set({ status: "in" });

  stopSync();
  const { error } = await supabase().auth.signOut({ scope: "local" });
  // Without a connection the server call fails, so the session is removed here.
  if (error) storedTokenKeys().forEach((key) => localStorage.removeItem(key));
  localStorage.removeItem(ACCOUNT);
  if (clean) await removeWorkspace(database, userId);
  else localStorage.removeItem(`studyverse-profile:${userId}`);
  location.replace("/login");
}
