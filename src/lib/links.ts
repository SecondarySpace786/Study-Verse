import type { Chapter } from "@/types";

export function readerHref(bookId: string, page?: number): string {
  return `/reader?book=${encodeURIComponent(bookId)}${page ? `&page=${page}` : ""}`;
}

export function bookHref(bookId: string, tab?: string): string {
  return `/book?id=${encodeURIComponent(bookId)}${tab ? `&tab=${tab}` : ""}`;
}

export function chapterHref(chapter: Pick<Chapter, "bookId" | "startPage">): string {
  return readerHref(chapter.bookId, chapter.startPage);
}

export function testHref(params: { subject?: string; chapter?: string; source?: string }): string {
  return `/quizzes?${new URLSearchParams({ new: "1", ...params })}`;
}

export function questionHref(id: string): string {
  return `/questions/all?id=${encodeURIComponent(id)}`;
}

export function exerciseHref(chapterId: string): string {
  return `/exercises?chapter=${encodeURIComponent(chapterId)}`;
}
