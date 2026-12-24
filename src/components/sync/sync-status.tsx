"use client";

import { CloudAlert, CloudCheck, CloudOff, CloudUpload, RefreshCw } from "lucide-react";
import { useState } from "react";
import { SyncDetails } from "@/components/sync/sync-details";
import { Dialog } from "@/components/ui/dialog";
import { tr } from "@/lib/i18n";
import type { SyncState } from "@/lib/sync/types";
import { cn } from "@/lib/utils";
import { useSync } from "@/stores/sync";

const META: Record<Exclude<SyncState, "off">, { label: string; icon: typeof CloudCheck; tone: string }> = {
  synced: { label: "Synced", icon: CloudCheck, tone: "text-good" },
  syncing: { label: "Syncing", icon: RefreshCw, tone: "text-blue-600 dark:text-blue-400" },
  offline: { label: "Offline", icon: CloudOff, tone: "text-gray-500 dark:text-gray-400" },
  pending: { label: "Pending changes", icon: CloudUpload, tone: "text-orange-600 dark:text-orange-400" },
  failed: { label: "Sync failed", icon: CloudAlert, tone: "text-bad" },
};

export function SyncStatus() {
  const state = useSync((s) => s.state);
  const [open, setOpen] = useState(false);
  if (state === "off") return null;
  const { label, icon: Icon, tone } = META[state];
  return (
    <>
      <button type="button" aria-label={tr(label)} title={tr(label)} onClick={() => setOpen(true)} className={cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-2 text-xs font-semibold hover:bg-muted", tone)}>
        <Icon className={cn("size-4", state === "syncing" && "animate-spin")} /> <span className="hidden sm:inline">{tr(label)}</span>
      </button>
      <Dialog open={open} onOpenChange={setOpen} title={tr("Synchronisation")}>
        <SyncDetails />
      </Dialog>
    </>
  );
}
