import "fake-indexeddb/auto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { StudyDatabase } from "@/lib/db";
import type { RemoteStore, SyncRecord } from "@/lib/sync/types";
import { OwnerMismatchError, SyncEngine } from "@/services/sync/engine";

class FakeCloud implements RemoteStore {
  private rows = new Map<string, SyncRecord & { seq: number }>();
  files = new Map<string, Blob>();
  private listeners = new Set<() => void>();
  private seq = 0;
  offline = false;

  async push(records: SyncRecord[]) {
    if (this.offline) throw new Error("offline");
    for (const record of records) {
      const key = `${record.table}:${record.id}`;
      if ((this.rows.get(key)?.updatedAt ?? 0) <= record.updatedAt) this.rows.set(key, { ...record, seq: ++this.seq });
    }
    this.listeners.forEach((listener) => listener());
  }
  async pull(cursor: number) {
    if (this.offline) throw new Error("offline");
    const records = [...this.rows.values()].filter((r) => r.seq > cursor).sort((a, b) => a.seq - b.seq);
    return { records, cursor: records.at(-1)?.seq ?? cursor, more: false };
  }
  async keys() {
    if (this.offline) throw new Error("offline");
    return new Set(this.rows.keys());
  }
  async exists(path: string) {
    return this.files.has(path);
  }
  subscribe(onChange: () => void) {
    this.listeners.add(onChange);
    return () => void this.listeners.delete(onChange);
  }
  async upload(path: string, blob: Blob) {
    this.files.set(path, blob);
  }
  async download(path: string) {
    const file = this.files.get(path);
    if (!file) throw new Error("Object not found");
    return file;
  }
}

let clock = 1000;
const open: { db: StudyDatabase; engine: SyncEngine }[] = [];

async function device(cloud: FakeCloud, name: string, userId = "user", prepare?: (db: StudyDatabase) => Promise<unknown>) {
  const db = new StudyDatabase(`${name}-${++clock}`);
  await prepare?.(db);
  const engine = new SyncEngine(db, cloud, userId, undefined, () => ++clock);
  await engine.start();
  open.push({ db, engine });
  return { db, engine };
}

const exam = (id: string, title: string) => ({ id, title, day: "2027-01-01", time: "09:00" });

async function until(check: () => Promise<boolean>) {
  for (let i = 0; i < 200; i++) {
    if (await check()) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  throw new Error("The devices did not converge.");
}

afterEach(async () => {
  for (const { db, engine } of open.splice(0)) {
    engine.stop();
    await db.delete();
  }
});

describe("SyncEngine", () => {
  it("sends changes and deletions between two devices", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    const laptop = await device(cloud, "laptop");

    await phone.db.exams.add(exam("e1", "Civics"));
    await until(async () => (await laptop.db.exams.get("e1"))?.title === "Civics");

    await laptop.db.exams.delete("e1");
    await until(async () => !(await phone.db.exams.get("e1")));
  });

  it("queues offline changes and sends them after reconnecting", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    const laptop = await device(cloud, "laptop");

    cloud.offline = true;
    await phone.db.exams.add(exam("e1", "Offline"));
    await until(async () => (await phone.db.outbox.count()) === 1);
    cloud.offline = false;
    await phone.engine.sync();
    await until(async () => (await laptop.db.exams.get("e1"))?.title === "Offline");
  });

  it("keeps local data and both reading histories when a device joins", async () => {
    const cloud = new FakeCloud();
    const book = (readPages: number[]) => ({ id: "civ", subjectId: "civ", readPages, lastPage: 1 }) as never;
    await device(cloud, "phone", "user", (db) => db.books.add(book([1, 2])));
    const laptop = await device(cloud, "laptop", "user", async (db) => {
      await db.books.add(book([3]));
      await db.exams.add(exam("local", "Kept"));
    });

    expect((await laptop.db.books.get("civ"))?.readPages).toEqual([1, 2, 3]);
    expect(await laptop.db.exams.get("local")).toBeDefined();
  });

  it("keeps syncing when one file cannot be uploaded", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    const laptop = await device(cloud, "laptop");
    cloud.upload = async () => {
      throw new Error("too large");
    };

    await phone.db.files.add({ id: "big", blob: new Blob(["pdf"]), name: "big.pdf" });
    await phone.db.exams.add(exam("e1", "Still sent"));

    await until(async () => (await laptop.db.exams.get("e1"))?.title === "Still sent");
    expect((await phone.db.outbox.toArray()).map((e) => e.key)).toEqual(["files:big"]);
  });

  it("does not let a new device overwrite cloud progress before it has downloaded it", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    await phone.db.exams.add(exam("e1", "Real title"));
    await until(async () => !(await phone.db.outbox.count()));

    cloud.offline = true;
    const laptop = await device(cloud, "laptop", "user", (db) => db.exams.add(exam("e1", "Fresh default")));
    await laptop.db.exams.update("e1", { title: "Edited before download" });
    cloud.offline = false;
    await laptop.engine.sync();

    await until(async () => (await laptop.db.exams.get("e1"))?.title === "Real title");
    await phone.engine.sync();
    expect((await phone.db.exams.get("e1"))?.title).toBe("Real title");
  });

  it("does not bring back a default row the student had deleted", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone", "user", (db) => db.exams.add(exam("seed", "Default")));
    await phone.db.exams.delete("seed");
    await until(async () => !(await phone.db.outbox.count()));

    const again = await device(cloud, "again", "user", (db) => db.exams.add(exam("seed", "Default")));
    expect(await again.db.exams.get("seed")).toBeUndefined();
  });

  it("confirms everything is in the cloud before a device may be cleared", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    phone.engine.stop();
    await phone.db.exams.add(exam("e1", "Added while sync was off"));
    expect(await phone.engine.flush()).toBe(true);

    const laptop = await device(cloud, "laptop");
    expect((await laptop.db.exams.get("e1"))?.title).toBe("Added while sync was off");

    cloud.offline = true;
    await laptop.db.exams.add(exam("e2", "Not uploaded"));
    expect(await laptop.engine.flush()).toBe(false);
  });

  it("refuses to mix two accounts on one device", async () => {
    const cloud = new FakeCloud();
    const { db, engine } = await device(cloud, "phone", "first");
    engine.stop();
    await expect(new SyncEngine(db, cloud, "second").start()).rejects.toBeInstanceOf(OwnerMismatchError);
  });
});

const book = (id: string, extra: object = {}) => ({ id, subjectId: "urd", title: id, fingerprint: "abc", readPages: [], lastPage: 1, ...extra }) as never;
const pdf = (id: string) => ({ id, blob: new Blob(["%PDF-1.7"]), name: `${id}.pdf` });

describe("SyncEngine files", () => {
  it("keeps downloading when a referenced file is missing from storage", async () => {
    const cloud = new FakeCloud();
    await cloud.push([{ table: "books", id: "eng", updatedAt: 1, deleted: false, data: { id: "eng", title: "English", readPages: [], cover: { __blob: "user/books/eng/cover", type: "image/webp" } } }]);
    await cloud.push([{ table: "exams", id: "later", updatedAt: 2, deleted: false, data: exam("later", "After the broken record") }]);

    const laptop = await device(cloud, "laptop");

    expect((await laptop.db.exams.get("later"))?.title).toBe("After the broken record");
    expect((await laptop.db.books.get("eng"))?.title).toBe("English");
  });

  it("lists a new book elsewhere while its PDF is still uploading", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    const laptop = await device(cloud, "laptop");
    cloud.upload = () => new Promise<void>(() => undefined);

    await phone.db.files.add(pdf("abbu"));
    await phone.db.books.add(book("abbu"));

    await until(async () => !!(await laptop.db.books.get("abbu")));
    expect(await laptop.db.files.get("abbu")).toBeUndefined();
  });

  it("sends a failed PDF on retry and leaves other devices to download it when opened", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    const upload = cloud.upload.bind(cloud);
    cloud.upload = async () => {
      throw new Error("connection lost");
    };
    await phone.db.files.add(pdf("abbu"));
    await until(async () => (await phone.db.outbox.count()) === 1);
    await phone.engine.settled();

    cloud.upload = upload;
    await phone.engine.retry();
    await phone.engine.settled();

    expect(cloud.files.has("user/files/abbu/blob")).toBe(true);
    const laptop = await device(cloud, "laptop");
    expect(await laptop.db.files.get("abbu")).toBeUndefined();
    expect(await phone.db.outbox.count()).toBe(0);
  });

  it("uploads again a file that has gone missing from storage", async () => {
    const cloud = new FakeCloud();
    const first = await device(cloud, "phone");
    await first.db.books.add(book("eng", { cover: new Blob(["cover"]) }));
    await first.db.files.add(pdf("eng"));
    await until(async () => cloud.files.size === 2 && !(await first.db.outbox.count()));
    cloud.files.clear();

    await first.engine.retry();

    await until(async () => cloud.files.size === 2);
  });

  it("lists a book without its cover and sends the cover on retry", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    const laptop = await device(cloud, "laptop");
    const upload = cloud.upload.bind(cloud);
    cloud.upload = async () => {
      throw new Error("storage refused");
    };

    await phone.db.books.add(book("eng", { cover: new Blob(["cover"]) }));
    await until(async () => !!(await laptop.db.books.get("eng")));
    await phone.engine.settled();
    expect(await phone.db.outbox.count()).toBe(1);

    cloud.upload = upload;
    expect(await phone.engine.retry()).toBe(true);
    await until(async () => !!(await laptop.db.books.get("eng"))?.cover);
  });

  it("does not resend a cover when only reading progress changes", async () => {
    const cloud = new FakeCloud();
    const phone = await device(cloud, "phone");
    const upload = vi.spyOn(cloud, "upload");
    await phone.db.books.add(book("eng", { cover: new Blob(["cover"]) }));
    await until(async () => !(await phone.db.outbox.count()) && upload.mock.calls.length === 1);

    await phone.db.books.update("eng", { lastPage: 85 });
    const laptop = await device(cloud, "laptop");

    await until(async () => (await laptop.db.books.get("eng"))?.lastPage === 85);
    expect(upload).toHaveBeenCalledTimes(1);
  });
});
