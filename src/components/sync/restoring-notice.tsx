"use client";

import { LoaderCircle } from "lucide-react";
import { tr } from "@/lib/i18n";
import { useSync } from "@/stores/sync";

/** Shown while a new device is still downloading. The page stays usable. */
export function RestoringNotice() {
  const show = useSync((s) => s.restoring && s.state === "syncing");
  if (!show) return null;
  return (
    <p role="status" className="mb-4 flex items-center gap-2 rounded-xl bg-muted px-3 py-2 text-sm text-ink-soft">
      <LoaderCircle className="size-4 shrink-0 animate-spin" /> {tr("Restoring your library in the background")}
    </p>
  );
}
