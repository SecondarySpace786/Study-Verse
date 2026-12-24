"use client";

import { liveQuery } from "dexie";
import { useEffect } from "react";
import { db } from "@/lib/db";
import { cloudEnabled, supabase } from "@/services/supabase";
import { SyncEngine } from "@/services/sync/engine";
import { SupabaseRemote } from "@/services/sync/supabase-remote";
import { cleanSettings, currentSettings, useSettings } from "@/stores/settings";
import { useSync } from "@/stores/sync";

/** Keeps the settings store and its synchronised database row equal, in both directions. */
function mirrorSettings(): () => void {
  const save = () => {
    const values = currentSettings() as unknown as Record<string, unknown>;
    void db.prefs.get("settings").then((row) => {
      if (JSON.stringify(row?.values) !== JSON.stringify(values)) return db.prefs.put({ id: "settings", values });
    });
  };
  const stopStore = useSettings.subscribe(save);
  let first = true;
  const incoming = liveQuery(() => db.prefs.get("settings")).subscribe((row) => {
    if (!row) return first ? save() : undefined;
    first = false;
    if (JSON.stringify(row.values) !== JSON.stringify(currentSettings())) useSettings.getState().set(cleanSettings(row.values));
  });
  return () => {
    stopStore();
    incoming.unsubscribe();
  };
}

export function SyncProvider() {
  useEffect(() => {
    if (!cloudEnabled) return;
    let engine: SyncEngine | undefined;
    let stopMirror: (() => void) | undefined;
    let userId: string | undefined;
    const set = useSync.getState().set;
    const stop = () => {
      engine?.stop();
      stopMirror?.();
      engine = undefined;
    };

    const { data } = supabase().auth.onAuthStateChange((_, session) => {
      set({ email: session?.user.email ?? null });
      if (session?.user.id === userId) return;
      stop();
      userId = session?.user.id;
      if (!userId) return set({ state: "off", problem: "" });
      engine = new SyncEngine(db, new SupabaseRemote(supabase(), userId), userId, (state) => set({ state }));
      // Supabase calls must not run inside the auth callback itself.
      setTimeout(() => {
        engine
          ?.start()
          .then(() => (stopMirror = mirrorSettings()))
          .catch((error: unknown) => set({ state: "failed", problem: error instanceof Error ? error.message : String(error) }));
      });
    });

    const retry = () => void engine?.sync();
    window.addEventListener("online", retry);
    return () => {
      window.removeEventListener("online", retry);
      data.subscription.unsubscribe();
      stop();
    };
  }, []);
  return null;
}
