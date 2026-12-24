"use client";

import { RefreshCw } from "lucide-react";
import { useRefresh } from "@/components/sync/use-refresh";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useSync } from "@/stores/sync";

export function RefreshButton({ className }: { className?: string }) {
  const { busy, run } = useRefresh();
  const { state, lastSyncedAt } = useSync();
  if (state === "off") return null;
  const last = lastSyncedAt ? ` · ${tr("Last synced {0}", new Date(lastSyncedAt).toLocaleTimeString())}` : "";
  return (
    <Tooltip label={tr("Refresh & Sync") + last}>
      <Button variant="ghost" size="icon" className={cn("shrink-0", className)} aria-label={tr("Refresh & Sync")} disabled={busy} onClick={() => void run()}>
        <RefreshCw className={cn("!size-4.5", busy && "animate-spin")} />
      </Button>
    </Tooltip>
  );
}
