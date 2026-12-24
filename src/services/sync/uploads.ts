import type { StudyDatabase } from "@/lib/db";
import { errorText, isBundledFile, tableOf } from "@/lib/sync/local";
import type { Retries } from "@/lib/sync/retries";
import type { RemoteStore } from "@/lib/sync/types";
import type { BlobSync } from "@/services/sync/blobs";

export interface UploadEvents {
  progress: (name: string, fraction: number) => void;
  uploaded: () => void;
}

/** Sends queued PDFs one at a time, apart from the records, so a large file delays nothing else. */
export class UploadQueue {
  private running: Promise<void> | null = null;
  private stopped = false;

  constructor(
    private readonly db: StudyDatabase,
    private readonly remote: RemoteStore,
    private readonly blobs: BlobSync,
    private readonly retries: Retries,
    private readonly events: UploadEvents,
  ) {}

  get busy(): boolean {
    return !!this.running;
  }

  /** Queued entries that hold a PDF still to be sent. */
  async waiting(): Promise<{ key: string; id: string; updatedAt: number }[]> {
    const entries = await this.db.outbox.filter((e) => e.table === "files").toArray();
    const waiting = [];
    for (const entry of entries) {
      if ((await this.db.files.get(entry.id)) && !(await isBundledFile(this.db, entry.id))) waiting.push(entry);
    }
    return waiting;
  }

  run(): Promise<void> {
    this.stopped = false;
    this.running ??= this.drain()
      .catch((error: unknown) => this.retries.fail("uploads", `Uploads stopped: ${errorText(error)}`))
      .finally(() => (this.running = null));
    return this.running;
  }

  stop(): void {
    this.stopped = true;
  }

  private async drain(): Promise<void> {
    const tried = new Set<string>();
    this.retries.succeed("uploads");
    for (;;) {
      const entry = (await this.waiting()).find((e) => !tried.has(e.key) && this.retries.ready(e.key));
      if (!entry || this.stopped) return;
      tried.add(entry.key);
      await this.send(entry);
    }
  }

  private async send({ key, id, updatedAt }: { key: string; id: string; updatedAt: number }): Promise<void> {
    const row = await tableOf(this.db, "files").get(id);
    if (!row) return;
    const name = String(row.name);
    try {
      this.events.progress(name, 0);
      const { data, problem } = await this.blobs.dehydrate("files", id, row, (fraction) => this.events.progress(name, fraction));
      if (problem) throw new Error(problem);
      await this.remote.push([{ table: "files", id, data, updatedAt, deleted: false }]);
      if ((await this.db.outbox.get(key))?.updatedAt === updatedAt) await this.db.outbox.delete(key);
      this.retries.succeed(key);
      this.events.uploaded();
    } catch (error) {
      this.retries.fail(key, `${name}: ${errorText(error)}`);
    }
  }
}
