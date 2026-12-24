import { liveQuery } from "dexie";
import { db } from "@/lib/db";
import { supabase } from "@/services/supabase";
import { SyncEngine } from "@/services/sync/engine";
import { SupabaseRemote } from "@/services/sync/supabase-remote";
import { cleanSettings, currentSettings, useSettings } from "@/stores/settings";
import { useSync } from "@/stores/sync";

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

/** Resolves after the first round, so a new device can wait for the account's progress. */
export async function startSync(userId: string): Promise<void> {
  stopSync();
  const set = useSync.getState().set;
  const current = (engine = new SyncEngine(db, new SupabaseRemote(supabase(), userId), userId, (state) => set({ state })));
  const retry = () => void current.sync();
  window.addEventListener("online", retry);
  stoppers.push(() => window.removeEventListener("online", retry));
  try {
    await current.start();
    if (engine === current) stoppers.push(mirrorSettings());
  } catch (error) {
    set({ state: "failed", problem: error instanceof Error ? error.message : String(error) });
  }
}

export function stopSync(): void {
  engine?.stop();
  engine = undefined;
  stoppers.forEach((stop) => stop());
  stoppers = [];
  useSync.getState().set({ state: "off", problem: "" });
}

/** True when nothing on this device is missing from the cloud. Gives up after `timeout`. */
export function flushSync(timeout = 20_000): Promise<boolean> {
  if (!engine) return Promise.resolve(false);
  const giveUp = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeout));
  return Promise.race([engine.flush().catch(() => false), giveUp]);
}
