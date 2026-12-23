import { db } from "@/lib/db";
import type { QuranVerse } from "@/types";

const API = "https://api.quran.com/api/v4";
const JALANDHRI = 234;

export const QURAN_SOURCE = "Quran.com: Uthmani text, translation by Fateh Muhammad Jalandhry";

export const TEXTBOOK_SURAHS = [
  { id: 2, name: "سورۃ البقرۃ", english: "Al-Baqarah", verses: 286, chapterId: "tar-1" },
  { id: 3, name: "سورۃ آل عمران", english: "Aal-e-Imran", verses: 200, chapterId: "tar-2" },
  { id: 8, name: "سورۃ الانفال", english: "Al-Anfal", verses: 75, chapterId: "tar-3" },
  { id: 9, name: "سورۃ التوبۃ", english: "At-Tawbah", verses: 129, chapterId: "tar-4" },
];

interface ApiVerse {
  verse_number: number;
  text_uthmani: string;
  words: { char_type_name: string; text_uthmani: string; translation?: { text: string | null } }[];
  translations: { text: string }[];
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Quran.com answered with status ${response.status}.`);
  return response.json() as Promise<T>;
}

function plainText(html: string): string {
  const spaced = html.replace(/<\/(p|h\d|li)>/gi, "\n\n").replace(/<sup[^>]*>.*?<\/sup>/gi, "");
  return (new DOMParser().parseFromString(spaced, "text/html").body.textContent ?? "").replace(/[ \t]+/g, " ").replace(/\n\s*\n+/g, "\n\n").trim();
}

export async function downloadSurah(surah: number, expected: number, onProgress?: (fraction: number) => void): Promise<void> {
  const verses: QuranVerse[] = [];
  const kept = new Map((await db.verses.where({ surah }).toArray()).map((v) => [v.id, v]));
  const fields = `language=ur&words=true&word_fields=text_uthmani&fields=text_uthmani&translations=${JALANDHRI}&per_page=50`;
  for (let page: number | null = 1; page; ) {
    const data: { verses: ApiVerse[]; pagination: { next_page: number | null } } = await getJson(`${API}/verses/by_chapter/${surah}?${fields}&page=${page}`);
    for (const verse of data.verses) {
      const id = `${surah}:${verse.verse_number}`;
      verses.push({
        id,
        surah,
        ayah: verse.verse_number,
        arabic: verse.text_uthmani.trim(),
        translation: plainText(verse.translations[0]?.text ?? ""),
        words: verse.words.filter((w) => w.char_type_name === "word").map((w) => ({ text: w.text_uthmani, meaning: w.translation?.text ?? "" })),
        memorized: kept.get(id)?.memorized ?? false,
        revise: kept.get(id)?.revise ?? false,
      });
    }
    onProgress?.(Math.min(1, verses.length / expected));
    page = data.pagination.next_page;
  }
  if (verses.length !== expected) throw new Error(`Expected ${expected} verses but received ${verses.length}. Nothing was saved.`);

  const info = await getJson<{ chapter_info: { text: string; source: string } }>(`${API}/chapters/${surah}/info?language=ur`).catch(() => null);
  await db.transaction("rw", db.verses, db.surahs, async () => {
    await db.verses.bulkPut(verses);
    if (info) await db.surahs.put({ id: surah, intro: plainText(info.chapter_info.text), source: info.chapter_info.source });
  });
}
