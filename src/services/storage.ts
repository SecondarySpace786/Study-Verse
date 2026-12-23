import { db } from "@/lib/db";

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

/** Clears everything on this device and starts again from the bundled textbooks. */
export async function resetEverything(): Promise<void> {
  await db.delete();
  for (const key of Object.keys(localStorage)) if (key.startsWith("studyverse")) localStorage.removeItem(key);
}
