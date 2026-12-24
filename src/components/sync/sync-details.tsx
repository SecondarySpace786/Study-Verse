"use client";

import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { useRefresh } from "@/components/sync/use-refresh";
import { useBooks } from "@/hooks/use-data";
import { useOnline } from "@/hooks/use-online";
import { displayLabel, tr } from "@/lib/i18n";
import { useSync } from "@/stores/sync";

function Fact({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex justify-between gap-4 py-2">
      <dt className="text-ink-soft">{label}</dt>
      <dd className="font-semibold tabular-nums">{value}</dd>
    </div>
  );
}

export function SyncDetails() {
  const sync = useSync();
  const online = useOnline();
  const books = useBooks();
  const { busy, run } = useRefresh();
  const failedUploads = sync.failures.filter((f) => f.key.startsWith("files:")).length;
  return (
    <div className="space-y-4 text-sm">
      <dl className="divide-y">
        <Fact label={tr("Connection")} value={online ? tr("Online") : tr("Offline")} />
        <Fact label={tr("Live updates")} value={sync.realtime ? tr("Connected") : tr("Reconnecting")} />
        <Fact label={tr("Last successful sync")} value={sync.lastSyncedAt ? new Date(sync.lastSyncedAt).toLocaleString() : tr("Not yet")} />
        <Fact label={tr("Pending changes")} value={sync.pendingChanges} />
        <Fact label={tr("Pending uploads")} value={sync.pendingUploads} />
        <Fact label={tr("Failed uploads")} value={failedUploads} />
        <Fact label={tr("Files uploaded this visit")} value={sync.uploadedFiles} />
        <Fact label={tr("Changes downloaded this visit")} value={sync.downloadedChanges} />
      </dl>
      {sync.activity && (
        <div role="status" className="space-y-1.5">
          <p className="break-words font-semibold">{tr(sync.activity, displayLabel(sync.subject.replace(/\.pdf$/i, ""), books ?? []))}</p>
          {sync.progress !== null && <ProgressBar label={tr("Upload progress")} value={Math.round(sync.progress * 100)} />}
        </div>
      )}
      {sync.failures.length > 0 && (
        <ul className="space-y-2">
          {sync.failures.slice(0, 5).map((failure) => (
            <li key={failure.key} className="break-words rounded-xl bg-bad/10 p-3">{failure.message}</li>
          ))}
          {sync.failures.length > 5 && <li className="text-ink-soft">{tr("{0} more problems", sync.failures.length - 5)}</li>}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void run()}>{tr("Sync Now")}</Button>
        <Button variant="outline" disabled={busy || !failedUploads} onClick={() => void run()}>{tr("Retry Failed Uploads")}</Button>
      </div>
    </div>
  );
}
