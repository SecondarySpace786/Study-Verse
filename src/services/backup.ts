import type { Table } from "dexie";
import { strFromU8, strToU8, unzip, zip, type AsyncZippable, type Unzipped } from "fflate";
import type { StudyDatabase } from "@/lib/db";
import { cleanSettings, type Settings } from "@/stores/settings";

const FORMAT = "studyverse-backup";
const VERSION = 1;

/** Required field types for each table. A backup is refused if any row does not match. */
const SCHEMA = {
  subjects: { name: "string", color: "string", order: "number" },
  books: { subjectId: "string", title: "string", totalPages: "number", readPages: "array", anchors: "array", order: "number" },
  chapters: { bookId: "string", subjectId: "string", title: "string", startPage: "number", endPage: "number", order: "number" },
  questions: { subjectId: "string", type: "string", text: "string", options: "array" },
  notes: { title: "string", html: "string", text: "string", tags: "array" },
  annotations: { bookId: "string", page: "number", kind: "string" },
  bookmarks: { bookId: "string", page: "number" },
  cards: { subjectId: "string", front: "string", back: "string", due: "string" },
  tests: { config: "object", questions: "array", answers: "array", startedAt: "number" },
  sessions: { day: "string", seconds: "number", kind: "string" },
  tasks: { day: "string", start: "string", minutes: "number", title: "string" },
  exams: { title: "string", day: "string" },
  kit: { subjectId: "string", kind: "string", title: "string" },
  pageText: { bookId: "string", page: "number", text: "string" },
  verses: { surah: "number", ayah: "number", arabic: "string", words: "array" },
  surahs: { intro: "string" },
  papers: { name: "string", header: "object", sections: "array" },
  chats: { title: "string", messages: "array" },
} as const;

type TableName = keyof typeof SCHEMA;
const TABLES = Object.keys(SCHEMA) as TableName[];
type Row = Record<string, unknown> & { id: string | number };

export interface Backup {
  createdAt: number;
  settings: Partial<Settings>;
  tables: Record<TableName, Row[]>;
  files: { id: string; name: string; blob: Blob }[];
  covers: { id: string; blob: Blob }[];
  attachments: { id: string; noteId: string; name: string; type: string; blob: Blob }[];
}

export type RestoreMode = "replace" | "keep-mine" | "use-backup";

export class BackupError extends Error {}

function typeOf(value: unknown): string {
  return Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
}

function checkRows(name: TableName, rows: unknown): Row[] {
  if (rows === undefined) return [];
  if (!Array.isArray(rows)) throw new BackupError(`The “${name}” section is damaged.`);
  const seen = new Set<unknown>();
  rows.forEach((row: unknown, index) => {
    const record = row as Row;
    const idType = name === "surahs" ? "number" : "string";
    if (typeOf(row) !== "object" || typeof record.id !== idType || seen.has(record.id)) throw new BackupError(`Row ${index + 1} of “${name}” is damaged.`);
    seen.add(record.id);
    for (const [field, type] of Object.entries(SCHEMA[name])) {
      if (typeOf(record[field]) !== type) throw new BackupError(`Row ${index + 1} of “${name}” has no valid “${field}”.`);
    }
  });
  return rows as Row[];
}

export function parseManifest(text: string) {
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError("This file is not valid JSON.");
  }
  if (typeOf(data) !== "object" || data.format !== FORMAT) throw new BackupError("This is not a StudyVerse backup.");
  if (typeof data.version !== "number" || data.version > VERSION) throw new BackupError("This backup was made by a newer version of StudyVerse.");
  const source = (data.tables ?? {}) as Record<string, unknown>;
  const tables = Object.fromEntries(TABLES.map((name) => [name, checkRows(name, source[name])])) as Backup["tables"];
  if (!tables.subjects.length) throw new BackupError("This backup contains no subjects.");
  return { data, tables, createdAt: Number(data.createdAt) || 0, settings: cleanSettings(data.settings) };
}

async function buildManifest(db: StudyDatabase, settings: Settings, includeFiles: boolean) {
  const entries = await Promise.all(TABLES.map(async (name) => [name, await (db[name] as Table).toArray()] as const));
  const tables = Object.fromEntries(entries);
  tables.books = tables.books.map(({ cover, ...book }: { cover?: Blob } & Record<string, unknown>) => {
    void cover;
    return includeFiles ? book : { ...book, hasFile: false };
  });
  return { format: FORMAT, version: VERSION, createdAt: Date.now(), settings, tables };
}

export async function exportJson(db: StudyDatabase, settings: Settings): Promise<Blob> {
  return new Blob([JSON.stringify(await buildManifest(db, settings, false))], { type: "application/json" });
}

const bytes = async (blob: Blob) => new Uint8Array(await blob.arrayBuffer());

export async function exportZip(db: StudyDatabase, settings: Settings): Promise<Blob> {
  const manifest = await buildManifest(db, settings, true);
  const [files, attachments, books] = await Promise.all([db.files.toArray(), db.attachments.toArray(), db.books.toArray()]);
  const content: AsyncZippable = {
    "data.json": strToU8(
      JSON.stringify({
        ...manifest,
        files: files.map(({ id, name }) => ({ id, name })),
        attachments: attachments.map(({ id, noteId, name, type }) => ({ id, noteId, name, type })),
      }),
    ),
  };
  for (const file of files) content[`pdf/${file.id}`] = [await bytes(file.blob), { level: 0 }];
  for (const item of attachments) content[`attachments/${item.id}`] = [await bytes(item.blob), { level: 0 }];
  for (const book of books) if (book.cover) content[`covers/${book.id}`] = [await bytes(book.cover), { level: 0 }];
  return new Promise((resolve, reject) => {
    zip(content, { level: 6 }, (error, data) => (error ? reject(error) : resolve(new Blob([data as Uint8Array<ArrayBuffer>], { type: "application/zip" }))));
  });
}

function listOf(value: unknown): Record<string, string>[] {
  return Array.isArray(value) ? value.filter((v) => typeOf(v) === "object" && typeof v.id === "string") : [];
}

export async function readBackup(file: Blob): Promise<Backup> {
  const isZip = (await file.slice(0, 2).text()) === "PK";
  if (!isZip) {
    const { tables, createdAt, settings } = parseManifest(await file.text());
    return { tables, createdAt, settings, files: [], covers: [], attachments: [] };
  }
  const content = await new Promise<Unzipped>((resolve, reject) => {
    void bytes(file).then((data) => unzip(data, (error, result) => (error ? reject(new BackupError("This backup file is damaged.")) : resolve(result))), reject);
  });
  if (!content["data.json"]) throw new BackupError("This is not a StudyVerse backup.");
  const { data, tables, createdAt, settings } = parseManifest(strFromU8(content["data.json"]));
  const blobOf = (path: string, type: string) => {
    const part = content[path];
    if (!part) throw new BackupError(`The backup is missing “${path}”.`);
    return new Blob([part as Uint8Array<ArrayBuffer>], { type });
  };
  return {
    tables,
    createdAt,
    settings,
    files: listOf(data.files).map(({ id, name }) => ({ id, name: String(name), blob: blobOf(`pdf/${id}`, "application/pdf") })),
    covers: tables.books.filter((b) => content[`covers/${b.id}`]).map((b) => ({ id: String(b.id), blob: blobOf(`covers/${b.id}`, "image/webp") })),
    attachments: listOf(data.attachments).map(({ id, noteId, name, type }) => ({ id, noteId: String(noteId), name: String(name), type: String(type), blob: blobOf(`attachments/${id}`, String(type)) })),
  };
}

/** Everything runs in one transaction: if any write fails, the current data is left as it was. */
export async function restoreBackup(db: StudyDatabase, backup: Backup, mode: RestoreMode): Promise<void> {
  await db.transaction("rw", db.tables, async () => {
    const localFiles = new Set(await db.files.toCollection().primaryKeys());
    const localCovers = new Map((await db.books.toArray()).map((b) => [b.id, b.cover]));
    if (mode === "replace") await Promise.all(db.tables.filter((t) => !["files", "meta", "outbox", "prefs"].includes(t.name)).map((t) => t.clear()));

    const put = async (table: Table, rows: Row[]) => {
      if (mode !== "keep-mine") return void (await table.bulkPut(rows));
      const existing = new Set(await table.toCollection().primaryKeys());
      await table.bulkAdd(rows.filter((row) => !existing.has(row.id)));
    };

    const covers = new Map(backup.covers.map((c) => [c.id, c.blob]));
    const backupFiles = new Set(backup.files.map((f) => f.id));
    const books = backup.tables.books.map((book) => {
      const id = String(book.id);
      return { ...book, cover: covers.get(id) ?? localCovers.get(id), hasFile: backupFiles.has(id) || localFiles.has(id) };
    });
    for (const name of TABLES) await put(db[name] as Table, name === "books" ? books : backup.tables[name]);
    await put(db.files as Table, backup.files);
    await put(db.attachments as Table, backup.attachments);

    if (mode === "replace") {
      const wanted = new Set(books.map((b) => b.id as string));
      await db.files.bulkDelete([...localFiles].filter((id) => !wanted.has(id)));
    }
  });
}
