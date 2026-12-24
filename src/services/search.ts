import { db } from "@/lib/db";
import { nameOf } from "@/lib/i18n";
import { bookHref, chapterHref, questionHref, readerHref } from "@/lib/links";
import { matches, snippet } from "@/lib/text";
import { titlesOf } from "@/lib/titles";
import type { Subject } from "@/types";

export interface SearchHit {
  id: string;
  title: string;
  detail: string;
  href: string;
  color?: string;
}

export interface SearchGroup {
  name: "Books" | "Chapters" | "Inside books" | "Questions and answers" | "Notes" | "Bookmarks" | "Flashcards" | "Topics";
  hits: SearchHit[];
}

const LIMIT = 6;

export async function searchEverything(query: string): Promise<SearchGroup[]> {
  if (query.trim().length < 2) return [];
  const [subjects, books, chapters] = await Promise.all([db.subjects.toArray(), db.books.toArray(), db.chapters.toArray()]);
  const subject = new Map<string, Subject>(subjects.map((s) => [s.id, s]));
  const book = new Map(books.map((b) => [b.id, b]));
  const color = (id?: string) => subject.get(id ?? "")?.color;
  const titles = (id: string) => (subject.has(id) ? titlesOf(subject.get(id)!) : []);
  const subjectName = (id?: string) => (subject.has(id ?? "") ? nameOf(subject.get(id!)!) : "");
  const bookName = (id: string) => (book.has(id) ? nameOf(book.get(id)!) : "");

  const [texts, questions, notes, bookmarks, cards, kit] = await Promise.all([
    db.pageText.filter((p) => !!p.text && matches(query, p.text)).limit(LIMIT).toArray(),
    db.questions.filter((q) => matches(query, q.text, q.answer, q.explanation, ...q.options)).limit(LIMIT).toArray(),
    db.notes.filter((n) => !n.deletedAt && matches(query, n.title, n.text, ...n.tags)).limit(LIMIT).toArray(),
    db.bookmarks.filter((b) => matches(query, b.label, ...(book.has(b.bookId) ? titlesOf(book.get(b.bookId)!) : []))).limit(LIMIT).toArray(),
    db.cards.filter((c) => matches(query, c.front, c.back)).limit(LIMIT).toArray(),
    db.kit.filter((k) => matches(query, k.title, k.body, k.meaning, k.synonyms, k.antonyms)).limit(LIMIT).toArray(),
  ]);

  const groups: SearchGroup[] = [
    {
      name: "Books",
      hits: books
        .filter((b) => matches(query, ...titlesOf(b), b.author, ...titles(b.subjectId)))
        .slice(0, LIMIT)
        .map((b) => ({ id: b.id, title: nameOf(b), detail: b.author, href: b.kind === "paper" ? readerHref(b.id) : bookHref(b.id), color: b.color ?? color(b.subjectId) })),
    },
    {
      name: "Chapters",
      hits: chapters
        .filter((c) => matches(query, c.title))
        .slice(0, LIMIT)
        .map((c) => ({ id: c.id, title: c.title, detail: `${bookName(c.bookId)}, page ${c.startPage}`, href: chapterHref(c), color: color(c.subjectId) })),
    },
    { name: "Inside books", hits: texts.map((p) => ({ id: p.id, title: snippet(p.text, query, 40), detail: `${bookName(p.bookId)}, page ${p.page}`, href: readerHref(p.bookId, p.page), color: color(book.get(p.bookId)?.subjectId) })) },
    { name: "Questions and answers", hits: questions.map((q) => ({ id: q.id, title: q.text, detail: subjectName(q.subjectId), href: questionHref(q.id), color: color(q.subjectId) })) },
    { name: "Notes", hits: notes.map((n) => ({ id: n.id, title: n.title || "Untitled note", detail: snippet(n.text, query, 30), href: `/notes?id=${n.id}`, color: color(n.subjectId) })) },
    { name: "Bookmarks", hits: bookmarks.map((b) => ({ id: b.id, title: b.label, detail: `${bookName(b.bookId)}, page ${b.page}`, href: readerHref(b.bookId, b.page), color: color(b.subjectId) })) },
    { name: "Flashcards", hits: cards.map((c) => ({ id: c.id, title: c.front, detail: c.back, href: `/flashcards?subject=${c.subjectId}`, color: color(c.subjectId) })) },
    { name: "Topics", hits: kit.map((k) => ({ id: k.id, title: k.title, detail: k.meaning || k.body, href: `/book?subject=${k.subjectId}&tab=kit`, color: color(k.subjectId) })) },
  ];
  return groups.filter((g) => g.hits.length);
}
