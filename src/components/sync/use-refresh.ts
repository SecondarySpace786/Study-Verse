import { useState } from "react";
import { toast } from "sonner";
import { profiles } from "@/components/profile/profile-sync";
import { tr } from "@/lib/i18n";
import { syncNow } from "@/services/sync/current";
import { useSync } from "@/stores/sync";

let active: Promise<void> | null = null;

async function refresh(): Promise<void> {
  if (!navigator.onLine) return void toast.error(tr("You are offline. Changes are saved on this device and sync when you reconnect."));
  const [synced] = await Promise.all([syncNow(), profiles()?.refresh()]);
  if (!synced) return void toast.error(tr("Synchronisation failed"), { description: useSync.getState().failures[0]?.message });
  toast.success(tr("Latest data loaded"), useSync.getState().pendingUploads ? { description: tr("Uploads continue in the background.") } : undefined);
}

/** Refreshes data in place, without reloading the page. Repeated calls share one run. */
export function useRefresh() {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    await (active ??= refresh().finally(() => (active = null)));
    setBusy(false);
  };
  return { busy, run };
}
