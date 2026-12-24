import type { Table } from "dexie";
import type { StudyDatabase } from "@/lib/db";

export type Row = Record<string, unknown>;

export interface Tagged {
  fromRemote?: boolean;
}

/** Runs a change that stays on this device: the sync hooks ignore it. */
export function changeLocally(db: StudyDatabase, tables: Table[], change: () => Promise<unknown>): Promise<void> {
  return db.transaction("rw", tables, async (transaction) => {
    (transaction as unknown as Tagged).fromRemote = true;
    await change();
  });
}

export const tableOf = (db: StudyDatabase, name: string): Table<Row, string | number> => db.table(name);

export const keyOf = (table: string, id: string): string | number => (table === "surahs" ? Number(id) : id);

/** Uploads are copies of a bundled textbook unless they carry a fingerprint. */
export async function isBundledFile(db: StudyDatabase, bookId: string): Promise<boolean> {
  const book = await db.books.get(bookId);
  return !!book?.bundledUrl && !book.fingerprint;
}

export const errorText = (error: unknown): string => String((error as { message?: string })?.message ?? error);

/** Equality that ignores key order, which the cloud does not keep. */
export function sameData(a: unknown, b: unknown): boolean {
  const stable = (value: unknown) =>
    JSON.stringify(value, (_, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
  return stable(a) === stable(b);
}
