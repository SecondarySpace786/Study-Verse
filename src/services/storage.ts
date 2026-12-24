import { db } from "@/lib/db";
import { useAuth } from "@/stores/auth";

export async function listFiles(): Promise<{ id: string; title: string; size: number; bundled: boolean }[]> {
  const books = new Map((await db.books.toArray()).map((b) => [b.id, b]));
  const rows: { id: string; title: string; size: number; bundled: boolean }[] = [];
  await db.files.each((file) => {
    const book = books.get(file.id);
    rows.push({ id: file.id, title: book?.title ?? file.name, size: file.blob.size, bundled: !!book?.bundledUrl });
  });
  return rows.sort((a, b) => b.size - a.size);
}

export async function removeLocalPdf(id: string): Promise<void> {
  await db.transaction("rw", db.files, db.books, async () => {
    await db.files.delete(id);
    await db.books.update(id, { hasFile: false });
  });
}

/** Clears this account's copy on this device. What is already in the cloud comes back on the next start. */
export async function resetEverything(): Promise<void> {
  await db.delete();
  const userId = useAuth.getState().userId;
  for (const key of [`studyverse-settings:${userId}`, "studyverse-reminders", "studyverse-theme"]) localStorage.removeItem(key);
}
