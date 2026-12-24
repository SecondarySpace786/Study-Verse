import Dexie, { type Table } from "dexie";
import type { StudyDatabase } from "@/lib/db";
import { mergeFirstLink, mergeIncoming } from "@/lib/sync/merge";
import type { BlobRef, RemoteStore, SyncRecord, SyncState } from "@/lib/sync/types";

/** Every table that belongs to the student. Page text is left out because each device can rebuild it. */
export const SYNCED_TABLES = [
  "subjects", "books", "chapters", "questions", "notes", "attachments", "annotations", "bookmarks", "cards",
  "tests", "sessions", "tasks", "exams", "kit", "files", "papers", "verses", "surahs", "prefs", "chats",
] as const;

const CURSOR = "syncCursor";
const OWNER = "syncOwner";
const BATCH = 200;

type Row = Record<string, unknown>;
interface Tagged {
  fromRemote?: boolean;
}

export class OwnerMismatchError extends Error {}

/** Runs a change that stays on this device: the sync hooks ignore it. */
export function changeLocally(db: StudyDatabase, tables: Table[], change: () => Promise<unknown>): Promise<void> {
  return db.transaction("rw", tables, async (transaction) => {
    (transaction as unknown as Tagged).fromRemote = true;
    await change();
  });
}

export class SyncEngine {
  private running: Promise<void> | null = null;
  private again = false;
  private stops: (() => void)[] = [];
  private stopped = false;
  private linked = false;
  private failed = false;

  constructor(
    private readonly db: StudyDatabase,
    private readonly remote: RemoteStore,
    private readonly userId: string,
    private readonly onState: (state: SyncState) => void = () => undefined,
    private readonly now: () => number = Date.now,
  ) {}

  async start(): Promise<void> {
    const owner = (await this.db.meta.get(OWNER))?.value;
    if (owner && owner !== this.userId) throw new OwnerMismatchError("This device holds another account’s library.");
    this.linked = !!owner;
    this.watchLocalChanges();
    this.stops.push(this.remote.subscribe(() => void this.sync(), (connected) => (connected ? void this.sync() : this.onState("offline"))));
    await this.sync();
  }

  stop(): void {
    this.stopped = true;
    this.stops.forEach((stop) => stop());
    this.stops = [];
  }

  /** True only when every local record is known to be in the cloud, so the device copy may be removed. */
  async flush(): Promise<boolean> {
    this.stopped = false;
    await this.sync();
    if (this.failed) return false;
    try {
      await this.enqueueMissing((await this.remote.pull(0)).records);
    } catch {
      return false;
    }
    await this.sync();
    return !this.failed && !(await this.db.outbox.count());
  }

  /** Runs one push and pull. Calls made while it runs cause one more round afterwards. */
  sync(): Promise<void> {
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = this.rounds().finally(() => (this.running = null));
    return this.running;
  }

  private async rounds(): Promise<void> {
    do {
      this.again = false;
      let step = "uploading changes";
      try {
        this.failed = false;
        this.onState("syncing");
        // Nothing is uploaded before the account's existing records have been downloaded.
        if (!this.linked) await this.link();
        await this.push();
        step = "downloading changes";
        await this.pull();
        this.onState((await this.db.outbox.count()) ? "pending" : "synced");
      } catch (error) {
        this.failed = true;
        // In the text itself, because the dev server's log drops the details of error objects.
        console.warn(`Synchronisation failed while ${step}: ${(error as { message?: string })?.message ?? error}`);
        this.onState(typeof navigator !== "undefined" && !navigator.onLine ? "offline" : "failed");
        return;
      }
    } while (this.again);
  }

  private table(name: string): Table<Row, string | number> {
    return this.db.table(name);
  }

  private watchLocalChanges(): void {
    for (const name of SYNCED_TABLES) {
      const table = this.table(name);
      const record = (id: unknown) => {
        const transaction = Dexie.currentTransaction;
        if (!transaction || (transaction as unknown as Tagged).fromRemote) return;
        // The outbox is outside this transaction, so it is written after the change commits.
        transaction.on("complete", () => {
          void this.enqueue(name, String(id), this.now()).then(() => this.sync());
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
    const { records, cursor } = await this.remote.pull(0);
    for (const record of records) {
      if (this.stopped) throw new Error("Synchronisation was stopped.");
      if (record.deleted || !record.data) {
        await this.remove(record.table, record.id);
        continue;
      }
      const local = await this.table(record.table).get(this.keyOf(record.table, record.id));
      const row = await this.hydrate(record.data);
      const merged = local ? mergeFirstLink(record.table, local, row) : row;
      await this.write(record.table, record.id, merged);
      if (local && (record.table === "books" || record.table === "questions")) await this.enqueue(record.table, record.id, this.now());
    }
    await this.enqueueMissing(records);
    this.linked = true;
    await this.db.meta.bulkPut([{ id: OWNER, value: this.userId }, { id: CURSOR, value: cursor }]);
  }

  /** Queues local records that the cloud has never seen. */
  private async enqueueMissing(records: SyncRecord[]): Promise<void> {
    const known = new Set(records.map((r) => `${r.table}:${r.id}`));
    for (const name of SYNCED_TABLES) {
      for (const key of await this.table(name).toCollection().primaryKeys()) {
        if (!known.has(`${name}:${key}`)) await this.enqueue(name, String(key), this.now());
      }
    }
  }

  private keyOf(table: string, id: string): string | number {
    return table === "surahs" ? Number(id) : id;
  }

  /** A record that cannot be uploaded, such as an oversized PDF, stays queued without blocking the rest. */
  private async push(): Promise<void> {
    const failed = new Set<string>();
    for (;;) {
      const entries = await this.db.outbox.filter((e) => !failed.has(e.key)).limit(BATCH).toArray();
      if (!entries.length) return;
      if (this.stopped) return;
      const records: SyncRecord[] = [];
      for (const { key, table, id, updatedAt } of entries) {
        const row = await this.table(table).get(this.keyOf(table, id));
        if (row && table === "files" && (await this.isBundled(id))) continue;
        try {
          records.push({ table, id, updatedAt, deleted: !row, data: row ? await this.dehydrate(table, id, row) : null });
        } catch (error) {
          console.warn(`Could not upload ${key}.`, error);
          failed.add(key);
        }
      }
      await this.remote.push(records);
      for (const entry of entries) {
        // A record edited again during the upload stays queued.
        if (!failed.has(entry.key) && (await this.db.outbox.get(entry.key))?.updatedAt === entry.updatedAt) await this.db.outbox.delete(entry.key);
      }
    }
  }

  /** Bundled textbooks come from shared storage, so they are not copied into each account. */
  private async isBundled(bookId: string): Promise<boolean> {
    const book = await this.db.books.get(bookId);
    return !!book?.bundledUrl && !book.fingerprint;
  }

  private async pull(): Promise<void> {
    const since = Number((await this.db.meta.get(CURSOR))?.value) || 0;
    const { records, cursor } = await this.remote.pull(since);
    for (const record of records) {
      if (this.stopped) return;
      const pending = await this.db.outbox.get(`${record.table}:${record.id}`);
      if (pending && pending.updatedAt > record.updatedAt) continue;
      const local = await this.table(record.table).get(this.keyOf(record.table, record.id));
      if (record.deleted || !record.data) {
        if (local) await this.remove(record.table, record.id);
      } else {
        const row = await this.hydrate(record.data);
        await this.write(record.table, record.id, local ? mergeIncoming(record.table, local, row) : row);
      }
      if (pending) await this.db.outbox.delete(pending.key);
    }
    await this.db.meta.put({ id: CURSOR, value: cursor });
  }

  private write(table: string, id: string, row: Row): Promise<void> {
    return changeLocally(this.db, [this.table(table)], () => this.table(table).put({ ...row, id: this.keyOf(table, id) }));
  }

  private remove(table: string, id: string): Promise<void> {
    return changeLocally(this.db, [this.table(table)], () => this.table(table).delete(this.keyOf(table, id)));
  }

  /** Moves binary fields into file storage and leaves a reference in their place. */
  private async dehydrate(table: string, id: string, row: Row): Promise<Row> {
    const data: Row = {};
    for (const [field, value] of Object.entries(row)) {
      if (value instanceof Blob) {
        const path = `${this.userId}/${table}/${encodeURIComponent(id)}/${field}`;
        await this.remote.upload(path, value);
        data[field] = { __blob: path, type: value.type } satisfies BlobRef;
      } else data[field] = value;
    }
    return data;
  }

  private async hydrate(data: Row): Promise<Row> {
    const row: Row = {};
    for (const [field, value] of Object.entries(data)) {
      const ref = value as BlobRef | null;
      row[field] = ref && typeof ref === "object" && "__blob" in ref ? await this.remote.download(ref.__blob) : value;
    }
    return row;
  }
}
