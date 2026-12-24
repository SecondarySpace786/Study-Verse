"use client";

import { displayLabel } from "@/lib/i18n";
import { useLiveQuery } from "dexie-react-hooks";
import { useMemo } from "react";
import { db } from "@/lib/db";
import type { StudyData } from "@/lib/stats";
import type { Book, Chapter, Subject } from "@/types";

export function useSubjects(): Subject[] | undefined {
  return useLiveQuery(() => db.subjects.orderBy("order").toArray(), []);
}

/** Active books in the student's own order. */
export function useBooks(kind: Book["kind"] = "textbook", archived = false): Book[] | undefined {
  return useLiveQuery(async () => (await db.books.orderBy("order").toArray()).filter((b) => b.kind === kind && b.archived === archived), [kind, archived]);
}

export function useBook(id: string | undefined): Book | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.books.get(id)) ?? null) : null), [id]);
}

export function useChapters(bookId?: string): Chapter[] | undefined {
  return useLiveQuery(async () => {
    const rows = bookId ? await db.chapters.where({ bookId }).toArray() : await db.chapters.toArray();
    return rows.sort((a, b) => a.bookId.localeCompare(b.bookId) || a.order - b.order);
  }, [bookId]);
}

export function useStudyData(): StudyData | undefined {
  return useLiveQuery(async () => {
    const [subjects, books, chapters, sessions, tests] = await Promise.all([
      db.subjects.orderBy("order").toArray(),
      db.books.orderBy("order").toArray(),
      db.chapters.toArray(),
      db.sessions.toArray(),
      db.tests.toArray(),
    ]);
    return { subjects, books, chapters: chapters.sort((a, b) => a.order - b.order), sessions, tests };
  }, []);
}

/** Shows a saved label with its subject name in the interface language. */
export function useDisplayLabel(): (label: string) => string {
  const subjects = useSubjects();
  return (label) => displayLabel(label, subjects ?? []);
}

export function useSubjectMap(): Map<string, Subject> {
  const subjects = useSubjects();
  return useMemo(() => new Map(subjects?.map((s) => [s.id, s])), [subjects]);
}

export function useChapterMap(): Map<string, Chapter> {
  const chapters = useChapters();
  return useMemo(() => new Map(chapters?.map((c) => [c.id, c])), [chapters]);
}
