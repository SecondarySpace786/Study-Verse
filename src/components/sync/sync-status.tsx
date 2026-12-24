"use client";

import { CloudAlert, CloudCheck, CloudOff, CloudUpload, RefreshCw } from "lucide-react";
import Link from "next/link";
import { tr } from "@/lib/i18n";
import type { SyncState } from "@/lib/sync/types";
import { cn } from "@/lib/utils";
import { useSync } from "@/stores/sync";

const META: Record<Exclude<SyncState, "off">, { label: string; icon: typeof CloudCheck; tone: string }> = {
  synced: { label: "Synced", icon: CloudCheck, tone: "text-good" },
  syncing: { label: "Syncing", icon: RefreshCw, tone: "text-ink-soft" },
  offline: { label: "Offline", icon: CloudOff, tone: "text-warn" },
  pending: { label: "Pending changes", icon: CloudUpload, tone: "text-warn" },
  failed: { label: "Sync failed", icon: CloudAlert, tone: "text-bad" },
};

export function SyncStatus() {
  const state = useSync((s) => s.state);
  if (state === "off") return null;
  const { label, icon: Icon, tone } = META[state];
  return (
    <Link href="/account" role="status" title={tr(label)} className={cn("inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-xs font-semibold", tone)}>
      <Icon className={cn("size-4", state === "syncing" && "animate-spin")} /> <span className="hidden sm:inline">{tr(label)}</span>
    </Link>
  );
}
