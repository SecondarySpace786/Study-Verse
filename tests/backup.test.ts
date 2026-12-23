import { beforeEach, describe, expect, it } from "vitest";
import { StudyDatabase } from "@/lib/db";
import { exportJson, exportZip, readBackup, restoreBackup } from "@/services/backup";
import { seedDatabase } from "@/services/seed";
import { DEFAULT_SETTINGS } from "@/stores/settings";

let db: StudyDatabase;
let count = 0;

beforeEach(async () => {
  db = new StudyDatabase(`test-${count++}`);
  await seedDatabase(db);
});

const card = { id: "c1", subjectId: "civ", front: "ریاست", back: "State", learned: false, difficult: false, ease: 2.5, interval: 0, reps: 0, due: "2027-01-01", createdAt: 0 };

describe("seeding", () => {
  it("adds seven subjects in the requested order and never reseeds", async () => {
    expect((await db.subjects.orderBy("order").toArray()).map((s) => s.id)).toEqual(["civ", "ilm", "tar", "eng", "isl", "urd", "ele"]);
    await db.books.delete("eng");
    await seedDatabase(db);
    expect(await db.books.get("eng")).toBeUndefined();
  });
});

describe("backup", () => {
  it("round-trips data and PDF files through a complete backup", async () => {
    await db.cards.add(card);
    await db.files.put({ id: "civ", name: "civics.pdf", blob: new Blob(["%PDF-test"]) });
    const file = await exportZip(db, { ...DEFAULT_SETTINGS, name: "Student" });
    const other = new StudyDatabase(`test-${count++}`);
    const backup = await readBackup(file);
    await restoreBackup(other, backup, "replace");
    expect(await other.cards.get("c1")).toEqual(card);
    expect((await other.books.get("civ"))?.hasFile).toBe(true);
    expect(backup.settings.name).toBe("Student");
    expect(await backup.files[0].blob.text()).toBe("%PDF-test");
  });

  it("handles duplicates the way the student chose", async () => {
    await db.cards.add(card);
    const backup = await readBackup(await exportJson(db, DEFAULT_SETTINGS));
    await db.cards.update("c1", { back: "mine" });
    await restoreBackup(db, backup, "keep-mine");
    expect((await db.cards.get("c1"))?.back).toBe("mine");
    await restoreBackup(db, backup, "use-backup");
    expect((await db.cards.get("c1"))?.back).toBe("State");
  });

  it("refuses damaged files", async () => {
    const good = JSON.parse(await (await exportJson(db, DEFAULT_SETTINGS)).text());
    const read = (value: unknown) => readBackup(new Blob([typeof value === "string" ? value : JSON.stringify(value)]));
    await expect(read("{oops")).rejects.toThrow("not valid JSON");
    await expect(read({ hello: 1 })).rejects.toThrow("not a StudyVerse backup");
    await expect(read("PK broken zip")).rejects.toThrow();
    good.tables.chapters[3].startPage = "seven";
    await expect(read(good)).rejects.toThrow("startPage");
  });

  it("leaves current data untouched when a restore fails half way", async () => {
    await db.cards.add(card);
    const backup = await readBackup(await exportJson(db, DEFAULT_SETTINGS));
    backup.tables.surahs = [{ id: null as unknown as number, intro: "" }];
    await expect(restoreBackup(db, backup, "replace")).rejects.toThrow();
    expect(await db.cards.get("c1")).toEqual(card);
    expect(await db.books.count()).toBe(7);
  });
});
