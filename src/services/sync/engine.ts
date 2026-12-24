import Dexie from "dexie";
import type { StudyDatabase } from "@/lib/db";
import { changeLocally, errorText, isBundledFile, keyOf, sameData, tableOf, type Row, type Tagged } from "@/lib/sync/local";
import { mergeFirstLink, mergeIncoming } from "@/lib/sync/merge";
import { Retries } from "@/lib/sync/retries";
import type { RemoteStore, SyncRecord, SyncReport, SyncState } from "@/lib/sync/types";
import { BlobSync } from "@/services/sync/blobs";
import { UploadQueue } from "@/services/sync/uploads";

/** Every table that belongs to the student. Page text is left out because each device can rebuild it. */
export const SYNCED_TABLES = [
  "subjects", "books", "chapters", "questions", "notes", "attachments", "annotations", "bookmarks", "cards",
  "tests", "sessions", "tasks", "exams", "kit", "files", "papers", "verses", "surahs", "prefs", "chats",
] as const;

const CURSOR = "syncCursor";
const OWNER = "syncOwner";
const BATCH = 200;
/** Commits can land slightly out of sequence order, so each pull re-reads a short tail. */
const OVERLAP = 50;
/** Changes made together are sent together. */
const GATHER_MS = 50;
const SYNC = "sync";

const isNetworkError = (message: string) => /fetch|network|timed? ?out|abort|offline/i.test(message);
const offline = () => typeof navigator !== "undefined" && navigator.onLine === false;

export class OwnerMismatchError extends Error {}

export class SyncEngine {
  private running: Promise<void> | null = null;
  private again = false;
  private stops: (() => void)[] = [];
  private stopped = false;
  private linked = false;
  private reconciled = false;
  private gather?: ReturnType<typeof setTimeout>;
  private retryTimer?: ReturnType<typeof setTimeout>;
  private reports = 0;
  private uploadedFiles = 0;
  private downloadedChanges = 0;
  private lastSyncedAt = 0;
  private readonly retries = new Retries();
  private readonly blobs: BlobSync;
  private readonly uploads: UploadQueue;

  constructor(
    private readonly db: StudyDatabase,
    private readonly remote: RemoteStore,
    private readonly userId: string,
    private readonly onReport: (report: Partial<SyncReport>) => void = () => undefined,
    private readonly now: () => number = Date.now,
  ) {
    this.blobs = new BlobSync(db, remote, userId);
    this.uploads = new UploadQueue(db, remote, this.blobs, this.retries, {
      progress: (subject, progress) => this.onReport({ state: "syncing", activity: "Uploading {0}", subject, progress }),
      uploaded: () => this.uploadedFiles++,
    });
  }

  async start(): Promise<void> {
    const owner = (await this.db.meta.get(OWNER))?.value;
    if (owner && owner !== this.userId) throw new OwnerMismatchError("This device holds another account’s library.");
    this.linked = !!owner;
    this.onReport({ restoring: !this.linked });
    this.watchLocalChanges();
    this.stops.push(
      this.remote.subscribe(
        () => void this.sync(),
        (realtime) => {
          this.onReport({ realtime });
          // Anything missed while disconnected is picked up now.
          if (realtime) void this.sync();
        },
      ),
    );
    await this.sync();
  }

  stop(): void {
    this.stopped = true;
    this.uploads.stop();
    clearTimeout(this.gather);
    clearTimeout(this.retryTimer);
    this.stops.forEach((stop) => stop());
    this.stops = [];
  }

  /** Forgets earlier failures and tries everything again. PDF uploads carry on in the background. */
  async retry(): Promise<boolean> {
    this.retries.reset();
    this.reconciled = false;
    await this.sync();
    return !this.retries.list().length;
  }

  /** Resolves once records and PDFs have had their turn. */
  async settled(): Promise<void> {
    await this.running;
    await this.uploads.run();
    await this.publish();
  }

  /** True only when every local record is known to be in the cloud, so the device copy may be removed. */
  async flush(): Promise<boolean> {
    this.stopped = false;
    this.retries.reset();
    await this.sync();
    await this.settled();
    if (this.retries.list().length) return false;
    try {
      await this.enqueueMissing(await this.remote.keys());
    } catch {
      return false;
    }
    await this.sync();
    await this.settled();
    return !this.retries.list().length && !(await this.db.outbox.count());
  }

  /** Runs one push and pull. Calls made while it runs cause one more round afterwards. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.rounds().finally(async () => {
      this.running = null;
      await this.publish();
      this.scheduleRetry();
      if (this.linked && !this.stopped && !offline()) void this.uploads.run().then(() => this.publish()).then(() => this.scheduleRetry());
    });
    return this.running;
  }

  private async rounds(): Promise<void> {
    do {
      this.again = false;
      let step = "uploading changes";
      try {
        this.onReport({ state: "syncing", activity: "Synchronising", subject: "", progress: null });
        // Nothing is uploaded before the account's existing records have been downloaded.
        if (!this.linked) await this.link();
        await this.push();
        step = "downloading changes";
        await this.pull();
        this.downloadedChanges += await this.blobs.fetchMissing(this.retries);
        this.retries.succeed(SYNC);
        this.lastSyncedAt = Date.now();
        this.reconcile();
      } catch (error) {
        // In the text itself, because the dev server's log drops the details of error objects.
        console.warn(`Synchronisation failed while ${step}: ${errorText(error)}`);
        this.retries.fail(SYNC, `Synchronisation failed while ${step}: ${errorText(error)}`);
        return;
      }
    } while (this.again && !this.stopped);
  }

  /** Once per start: queues records and files that an earlier session never got into the cloud. */
  private reconcile(): void {
    if (this.reconciled || this.stopped) return;
    this.reconciled = true;
    void (async () => {
      try {
        const before = await this.db.outbox.count();
        await this.enqueueMissing(await this.remote.keys());
        await this.blobs.repair((table, id) => this.enqueue(table, id, this.now()));
        this.retries.succeed("repair");
        if ((await this.db.outbox.count()) > before) this.requestSync();
      } catch (error) {
        this.reconciled = false;
        this.retries.fail("repair", `Could not check the cloud copy: ${errorText(error)}`);
      }
      await this.publish();
    })();
  }

  private async publish(): Promise<void> {
    if (this.stopped) return;
    try {
      await this.report();
    } catch (error) {
      // The database closes under a report only when the account is being removed.
      if (!this.stopped) console.warn(`Could not read the sync status: ${errorText(error)}`);
    }
  }

  private async report(): Promise<void> {
    const turn = ++this.reports;
    const pendingChanges = await this.db.outbox.count();
    const pendingUploads = (await this.uploads.waiting()).length;
    if (turn !== this.reports || this.stopped) return;
    const failures = this.retries.list();
    const busy = !!this.running || this.uploads.busy;
    const state: SyncState = offline() ? "offline" : busy ? "syncing" : failures.length ? "failed" : pendingChanges ? "pending" : "synced";
    this.onReport({
      state, failures, pendingChanges, pendingUploads,
      uploadedFiles: this.uploadedFiles,
      downloadedChanges: this.downloadedChanges,
      lastSyncedAt: this.lastSyncedAt,
      restoring: !this.linked,
      ...(busy ? {} : { activity: "", subject: "", progress: null }),
    });
  }

  private scheduleRetry(): void {
    clearTimeout(this.retryTimer);
    const delay = this.retries.nextDelay();
    if (delay !== null && !this.stopped) this.retryTimer = setTimeout(() => void this.sync(), delay + GATHER_MS);
  }

  private requestSync(): void {
    clearTimeout(this.gather);
    this.gather = setTimeout(() => void this.sync(), GATHER_MS);
  }

  private watchLocalChanges(): void {
    for (const name of SYNCED_TABLES) {
      const table = tableOf(this.db, name);
      const record = (id: unknown) => {
        const transaction = Dexie.currentTransaction;
        if (!transaction || (transaction as unknown as Tagged).fromRemote) return;
        // The outbox is outside this transaction, so it is written after the change commits.
        transaction.on("complete", () => {
          void this.enqueue(name, String(id), this.now())
            .then(() => this.requestSync())
            // The next start finds anything that could not be queued.
            .catch((error: unknown) => console.warn(`Could not queue a change: ${errorText(error)}`));
        });
      };
      const creating = (key: unknown, row: Row) => record(key ?? row.id);
      const updating = (_: unknown, key: unknown) => record(key);
      const deleting = (key: unknown) => record(key);
      table.hook("creating", creating);
      table.hook("updating", updating);
      table.hook("deleting", deleting);
      this.stops.push(() => {
        table.hook("creating").unsubscribe(creating);
        table.hook("updating").unsubscribe(updating);
        table.hook("deleting").unsubscribe(deleting);
      });
    }
  }

  private async enqueue(table: string, id: string, updatedAt: number): Promise<void> {
    await Dexie.ignoreTransaction(() => this.db.outbox.put({ key: `${table}:${id}`, table, id, updatedAt }));
  }

  /** First sync for this device: merge what the account has, then upload what it lacks. */
  private async link(): Promise<void> {
    const known = new Set<string>();
    let cursor = 0;
    for (let more = true; more; ) {
      const page = await this.remote.pull(cursor);
      await this.apply(page.records, true);
      for (const record of page.records) known.add(`${record.table}:${record.id}`);
      ({ cursor, more } = page);
    }
    await this.enqueueMissing(known);
    this.linked = true;
    await this.db.meta.bulkPut([{ id: OWNER, value: this.userId }, { id: CURSOR, value: cursor }]);
  }

  /** Queues local records that the cloud has never seen. */
  private async enqueueMissing(known: Set<string>): Promise<void> {
    for (const name of SYNCED_TABLES) {
      for (const key of await tableOf(this.db, name).toCollection().primaryKeys()) {
        const entry = `${name}:${key}`;
        if (!known.has(entry) && !(await this.db.outbox.get(entry))) await this.enqueue(name, String(key), this.now());
      }
    }
  }

  /** Sends records. PDFs that still need uploading are left to the upload queue. */
  private async push(): Promise<void> {
    const tried = new Set<string>();
    for (;;) {
      const entries = await this.db.outbox.filter((e) => !tried.has(e.key) && this.retries.ready(e.key)).limit(BATCH).toArray();
      if (!entries.length || this.stopped) return;
      const records: SyncRecord[] = [];
      const done = new Set<string>();
      for (const { key, table, id, updatedAt } of entries) {
        tried.add(key);
        const row = await tableOf(this.db, table).get(keyOf(table, id));
        if (row && table === "files") {
          if (await isBundledFile(this.db, id)) done.add(key);
          continue;
        }
        const { data, problem } = row ? await this.blobs.dehydrate(table, id, row) : { data: null, problem: undefined };
        if (problem) this.retries.fail(key, problem);
        // A book is listed on other devices even while its cover cannot be uploaded.
        if (problem && table !== "books") continue;
        if (!problem) done.add(key);
        records.push({ table, id, updatedAt, deleted: !row, data });
      }
      const rejected = await this.send(records);
      for (const { key, updatedAt } of entries) {
        if (!done.has(key) || rejected.has(key)) continue;
        this.retries.succeed(key);
        // A record edited again during the upload stays queued.
        if ((await this.db.outbox.get(key))?.updatedAt === updatedAt) await this.db.outbox.delete(key);
      }
    }
  }

  /** If the cloud refuses a batch, sends it one by one so a single bad record cannot hold back the rest. */
  private async send(records: SyncRecord[]): Promise<Set<string>> {
    const rejected = new Set<string>();
    if (!records.length) return rejected;
    try {
      await this.remote.push(records);
    } catch (error) {
      if (records.length < 2 || isNetworkError(errorText(error))) throw error;
      for (const record of records) {
        const key = `${record.table}:${record.id}`;
        try {
          await this.remote.push([record]);
        } catch (single) {
          rejected.add(key);
          this.retries.fail(key, `${key}: ${errorText(single)}`);
        }
      }
      if (rejected.size === records.length) throw error;
    }
    return rejected;
  }

  private async pull(): Promise<void> {
    const saved = Number((await this.db.meta.get(CURSOR))?.value) || 0;
    let after = Math.max(0, saved - OVERLAP);
    for (let more = true; more && !this.stopped; ) {
      const page = await this.remote.pull(after);
      await this.apply(page.records, false);
      ({ cursor: after, more } = page);
      await this.db.meta.put({ id: CURSOR, value: Math.max(saved, after) });
    }
  }

  /** Writes incoming records, one transaction per table. */
  private async apply(records: SyncRecord[], first: boolean): Promise<void> {
    for (const name of new Set(records.map((r) => r.table))) {
      if (this.stopped) throw new Error("Synchronisation was stopped.");
      const table = tableOf(this.db, name);
      const incoming = records.filter((r) => r.table === name);
      const locals = await table.bulkGet(incoming.map((r) => keyOf(name, r.id)));
      const puts: Row[] = [];
      const deletes: (string | number)[] = [];
      for (const [index, record] of incoming.entries()) {
        const key = `${name}:${record.id}`;
        const pending = await this.db.outbox.get(key);
        if (!first && pending && pending.updatedAt > record.updatedAt) continue;
        // An equal time is this device's own record coming back, which the push settles.
        if (pending && !first && record.updatedAt > pending.updatedAt) {
          await this.db.outbox.delete(key);
          this.retries.succeed(key);
        }
        const local = locals[index];

        if (record.deleted || !record.data) {
          await this.blobs.forget(name, record.id);
          if (local) deletes.push(keyOf(name, record.id));
          continue;
        }
        const { plain, refs } = this.blobs.split(record.data);
        if (name === "files") {
          // PDFs are fetched when opened. A copy that no longer matches the cloud is dropped.
          const size = refs[0]?.[1].size;
          if (local && size && (local.blob as Blob).size !== size) deletes.push(record.id);
          continue;
        }
        const needsRow = name === "attachments" && !local;
        for (const [field, ref] of refs) await this.blobs.want({ table: name, id: record.id, field, ref, row: needsRow ? plain : undefined });
        if (needsRow) continue;

        const files = Object.fromEntries(Object.entries(local ?? {}).filter(([, value]) => value instanceof Blob));
        const current = local && Object.fromEntries(Object.entries(local).filter(([field]) => !(field in files)));
        const merged = current ? (first ? mergeFirstLink : mergeIncoming)(name, current, plain) : plain;
        if (current && sameData(current, merged)) continue;
        puts.push({ ...files, ...merged, id: keyOf(name, record.id) });
        if (first && current && (name === "books" || name === "questions") && !sameData(merged, plain)) await this.enqueue(name, record.id, this.now());
      }
      if (!puts.length && !deletes.length) continue;
      await changeLocally(this.db, [table], async () => {
        await table.bulkPut(puts);
        await table.bulkDelete(deletes);
      });
      this.downloadedChanges += puts.length + deletes.length;
    }
  }
}
