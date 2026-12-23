import { db } from "@/lib/db";
import { uid } from "@/lib/utils";
import type { Note } from "@/types";

export const NOTE_COLORS = [
  { name: "Plain", value: "" },
  { name: "Yellow", value: "#e6ac00" },
  { name: "Green", value: "#2f9e44" },
  { name: "Blue", value: "#1c7ed6" },
  { name: "Pink", value: "#d6336c" },
  { name: "Purple", value: "#7048e8" },
];

export async function createNote(fields: Partial<Note> = {}): Promise<Note> {
  const now = Date.now();
  const note: Note = { id: uid(), title: "", html: "", text: "", color: "", dir: "auto", tags: [], pinned: false, favorite: false, createdAt: now, updatedAt: now, ...fields };
  await db.notes.add(note);
  return note;
}

export async function deleteNoteForever(id: string): Promise<void> {
  await db.transaction("rw", db.notes, db.attachments, async () => {
    await db.attachments.where({ noteId: id }).delete();
    await db.notes.delete(id);
  });
}

const MAX_SIDE = 1400;

/** Shrinks a photo so notes stay quick to load and back up. */
export async function imageToDataUrl(file: Blob, maxSide = MAX_SIDE): Promise<string> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL("image/webp", 0.82);
}
