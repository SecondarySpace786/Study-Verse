import { liveQuery } from "dexie";
import { db } from "@/lib/db";
import { errorText } from "@/lib/sync/local";
import { publishableKey, supabase, supabaseUrl } from "@/services/supabase";
import { SyncEngine } from "@/services/sync/engine";
import { SupabaseRemote } from "@/services/sync/supabase-remote";
import { cleanSettings, currentSettings, useSettings } from "@/stores/settings";
import { useSync } from "@/stores/sync";

/** A safety net for events Realtime could not deliver. */
const FALLBACK_MS = 60_000;

/** The one sync engine of the signed-in account. */
let engine: SyncEngine | undefined;
let stoppers: (() => void)[] = [];

/** Keeps the settings store and its synchronised database row equal, in both directions. */
function mirrorSettings(): () => void {
  const database = db;
  const save = () => {
    const values = currentSettings() as unknown as Record<string, unknown>;
    void database.prefs.get("settings").then((row) => {
      if (JSON.stringify(row?.values) !== JSON.stringify(values)) return database.prefs.put({ id: "settings", values });
    });
  };
  const stopStore = useSettings.subscribe(save);
  let first = true;
  const incoming = liveQuery(() => database.prefs.get("settings")).subscribe((row) => {
    if (!row) return first ? save() : undefined;
    first = false;
    if (JSON.stringify(row.values) !== JSON.stringify(currentSettings())) useSettings.getState().set(cleanSettings(row.values));
  });
  return () => {
    stopStore();
    incoming.unsubscribe();
  };
}

function listen(target: EventTarget, event: string, handler: () => void): void {
  target.addEventListener(event, handler);
  stoppers.push(() => target.removeEventListener(event, handler));
}

/** Synchronises when the connection or the tab comes back, and now and then while it is open. */
function watchDevice(current: SyncEngine): void {
  const visible = () => document.visibilityState === "visible";
  listen(window, "online", () => void current.retry());
  listen(window, "offline", () => useSync.getState().set({ state: "offline" }));
  listen(document, "visibilitychange", () => visible() && void current.sync());
  listen(window, "pageshow", () => void current.sync());
  const timer = setInterval(() => visible() && void current.sync(), FALLBACK_MS);
  stoppers.push(() => clearInterval(timer));
}

export async function startSync(userId: string): Promise<void> {
  stopSync();
  const set = useSync.getState().set;
  const remote = new SupabaseRemote(supabase(), userId, supabaseUrl!, publishableKey!);
  const current = (engine = new SyncEngine(db, remote, userId, (report) => engine === current && set(report)));
  watchDevice(current);
  try {
    await current.start();
    if (engine === current) stoppers.push(mirrorSettings());
  } catch (error) {
    set({ state: "failed", failures: [{ key: "sync", message: errorText(error) }] });
  }
}

export function stopSync(): void {
  engine?.stop();
  engine = undefined;
  stoppers.forEach((stop) => stop());
  stoppers = [];
  useSync.getState().reset();
}

/** Sends what is waiting and fetches what is new. False when something failed. */
export async function syncNow(): Promise<boolean> {
  return (await engine?.retry()) ?? false;
}

/** True when nothing on this device is missing from the cloud. Gives up after `timeout`. */
export function flushSync(timeout = 20_000): Promise<boolean> {
  if (!engine) return Promise.resolve(false);
  const giveUp = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeout));
  return Promise.race([engine.flush().catch(() => false), giveUp]);
}
