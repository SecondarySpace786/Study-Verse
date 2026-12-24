import type { StudyDatabase } from "@/lib/db";
import { changeLocally, errorText, isBundledFile, keyOf, tableOf, type Row } from "@/lib/sync/local";
import type { Retries } from "@/lib/sync/retries";
import type { BlobRef, Progress, RemoteStore } from "@/lib/sync/types";

const PREFIX = "blob:";

/** A file the cloud has and this device may still need. `row` is kept for records that cannot exist without it. */
interface Wanted {
  table: string;
  id: string;
  field: string;
  ref: BlobRef;
  row?: Row;
}

export const isRef = (value: unknown): value is BlobRef => !!value && typeof value === "object" && "__blob" in value;

const outdated = (blob: unknown, ref: BlobRef) => !(blob instanceof Blob) || (!!ref.size && blob.size !== ref.size);

/** Moves binary fields between records and file storage. */
export class BlobSync {
  constructor(
    private readonly db: StudyDatabase,
    private readonly remote: RemoteStore,
    private readonly userId: string,
  ) {}

  path(table: string, id: string, field: string): string {
    return `${this.userId}/${table}/${encodeURIComponent(id)}/${field}`;
  }

  /**
   * Leaves a reference in place of each file, uploading those the cloud does not have.
   * A file that fails is left out and reported, so the rest of the record can still be sent.
   */
  async dehydrate(table: string, id: string, row: Row, onProgress?: Progress): Promise<{ data: Row; problem?: string }> {
    const data: Row = {};
    let problem: string | undefined;
    for (const [field, value] of Object.entries(row)) {
      if (!(value instanceof Blob)) {
        data[field] = value;
        continue;
      }
      const known = await this.wanted(table, id, field);
      const ref: BlobRef = { __blob: this.path(table, id, field), type: value.type, size: value.size };
      // A queued PDF row always means new bytes. Covers are resent only when they differ.
      const unchanged = table !== "files" && known?.ref.size === value.size && known.ref.type === value.type;
      try {
        if (!unchanged) await this.remote.upload(ref.__blob, value, onProgress);
        if (table !== "files") await this.want({ table, id, field, ref });
        data[field] = ref;
      } catch (error) {
        problem = errorText(error);
      }
    }
    // Files this device has not downloaded yet must stay in the record.
    for (const wanted of await this.wantedBy(table, id)) if (!(wanted.field in row)) data[wanted.field] = wanted.ref;
    return { data, problem };
  }

  split(data: Row): { plain: Row; refs: [string, BlobRef][] } {
    const plain: Row = {};
    const refs: [string, BlobRef][] = [];
    for (const [field, value] of Object.entries(data)) {
      if (isRef(value)) refs.push([field, value]);
      else plain[field] = value;
    }
    return { plain, refs };
  }

  want(wanted: Wanted): Promise<unknown> {
    return this.db.meta.put({ id: `${PREFIX}${wanted.table}:${wanted.id}:${wanted.field}`, value: JSON.stringify(wanted) });
  }

  forget(table: string, id: string): Promise<unknown> {
    return this.db.meta.where("id").startsWith(`${PREFIX}${table}:${id}:`).delete();
  }

  /** Downloads covers and attachments that are referenced but not here. PDFs wait until they are opened. */
  async fetchMissing(retries: Retries): Promise<number> {
    let downloaded = 0;
    const entries = await this.db.meta.where("id").startsWith(PREFIX).toArray();
    // Failures of records deleted since are no longer problems.
    retries.keep(PREFIX, new Set(entries.map((e) => e.id)));
    for (const entry of entries) {
      const { table, id, field, ref, row } = JSON.parse(String(entry.value)) as Wanted;
      const local = await tableOf(this.db, table).get(keyOf(table, id));
      const base = local ?? row;
      if (!base || !outdated(local?.[field], ref) || !retries.ready(entry.id)) continue;
      try {
        const blob = await this.remote.download(ref.__blob);
        await changeLocally(this.db, [tableOf(this.db, table)], () => tableOf(this.db, table).put({ ...base, [field]: blob }));
        retries.succeed(entry.id);
        downloaded++;
      } catch (error) {
        retries.fail(entry.id, `Could not download a ${field === "cover" ? "book cover" : "file"}: ${errorText(error)}`);
      }
    }
    return downloaded;
  }

  /** Sends again any file this device holds that has gone missing from cloud storage. */
  async repair(requeue: (table: string, id: string) => Promise<void>): Promise<void> {
    for (const [table, field] of [["files", "blob"], ["books", "cover"], ["attachments", "blob"]] as const) {
      for (const key of await tableOf(this.db, table).toCollection().primaryKeys()) {
        const id = String(key);
        if (table === "files" && (await isBundledFile(this.db, id))) continue;
        if (await this.db.outbox.get(`${table}:${id}`)) continue;
        const blob = (await tableOf(this.db, table).get(key))?.[field];
        const path = this.path(table, id, field);
        if (!(blob instanceof Blob) || (await this.remote.exists(path))) continue;
        // A cover is sent directly: queueing its book could overwrite newer reading progress.
        if (table === "books") await this.remote.upload(path, blob);
        else await requeue(table, id);
      }
    }
  }

  private async wanted(table: string, id: string, field: string): Promise<Wanted | undefined> {
    const entry = await this.db.meta.get(`${PREFIX}${table}:${id}:${field}`);
    return entry && (JSON.parse(String(entry.value)) as Wanted);
  }

  private async wantedBy(table: string, id: string): Promise<Wanted[]> {
    const entries = await this.db.meta.where("id").startsWith(`${PREFIX}${table}:${id}:`).toArray();
    return entries.map((entry) => JSON.parse(String(entry.value)) as Wanted);
  }
}
