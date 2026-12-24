import type { TutorRequest } from "@/lib/tutor";
import { db } from "@/lib/db";
import { acquirePdf } from "@/services/pdf-cache";
import { renderToCanvas } from "@/services/pdf";
import { cloudEnabled, supabase } from "@/services/supabase";
import type { ChatMessage, Question } from "@/types";

async function pageImage(bookId: string, page: number): Promise<string | undefined> {
  const book = await db.books.get(bookId);
  if (!book?.hasFile) return undefined;
  const { promise, release } = acquirePdf(book);
  try {
    const canvas = await renderToCanvas(await (await promise).getPage(page), 900);
    return canvas.toDataURL("image/jpeg", 0.7).split(",")[1];
  } finally {
    release();
  }
}

/** Describes what the student has open, read from the address bar. */
export async function studyContext(location: { pathname: string; search: string }, question?: Question): Promise<TutorRequest["context"]> {
  const params = new URLSearchParams(location.search);
  const bookId = question?.bookId ?? params.get("book") ?? (location.pathname === "/book" ? params.get("id") : null);
  const book = bookId ? await db.books.get(bookId) : undefined;
  if (!book) return { question: question?.text };
  const open = location.pathname === "/reader" ? Number(params.get("page")) || book.lastPage : undefined;
  const page = question?.page ?? open;
  const chapter = (await db.chapters.where({ bookId: book.id }).toArray()).find((c) => (question?.chapterId ? c.id === question.chapterId : !!page && page >= c.startPage && page <= c.endPage));
  const text = question && [question.text, ...question.options].join("\n");
  return { book: book.title, chapter: chapter?.title, page, question: text, pageImage: page ? await pageImage(book.id, page).catch(() => undefined) : undefined };
}

export async function saveChat(id: string, messages: ChatMessage[]): Promise<void> {
  await db.chats.put({ id, title: messages[0].content.slice(0, 60), messages, updatedAt: Date.now() });
}

/** Sends the conversation and reports the reply as it arrives. */
export async function askTutorApi(request: TutorRequest, onText: (text: string) => void, signal: AbortSignal): Promise<string> {
  const token = cloudEnabled ? (await supabase().auth.getSession()).data.session?.access_token : undefined;
  const response = await fetch("/api/tutor", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) },
    body: JSON.stringify(request),
    signal,
  });
  if (!response.ok || !response.body) throw new Error((await response.text()) || "The tutor could not be reached.");
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let text = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return text;
    text += value;
    onText(text);
  }
}
