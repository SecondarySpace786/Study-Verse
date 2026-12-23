"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { tr } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/fields";
import { db } from "@/lib/db";
import { toPdf } from "@/lib/pages";
import { uid } from "@/lib/utils";
import { newChapter } from "@/services/seed";
import type { Book, Chapter } from "@/types";

const useChapterEditor = create<{ target: { book: Book; chapter?: Chapter; order: number } | null }>(() => ({ target: null }));
export const openChapterEditor = (book: Book, order: number, chapter?: Chapter) => useChapterEditor.setState({ target: { book, chapter, order } });

export function ChapterEditor() {
  const target = useChapterEditor((s) => s.target);
  if (!target) return null;
  return <Form key={target.chapter?.id ?? "new"} {...target} />;
}

function Form({ book, chapter, order }: { book: Book; chapter?: Chapter; order: number }) {
  const close = () => useChapterEditor.setState({ target: null });
  const [title, setTitle] = useState(chapter?.title ?? "");
  const [pages, setPages] = useState({ start: chapter?.startPage ?? "", end: chapter?.endPage ?? "", exStart: chapter?.exerciseStart ?? "", exEnd: chapter?.exerciseEnd ?? "" });
  const [deadline, setDeadline] = useState(chapter?.deadline ?? "");
  const [printed, setPrinted] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const read = (value: string | number) => (value === "" ? undefined : printed ? (toPdf(book, Number(value)) ?? NaN) : Number(value));
    const start = read(pages.start);
    const end = read(pages.end);
    const exStart = read(pages.exStart);
    const exEnd = read(pages.exEnd) ?? (exStart ? end : undefined);
    const all = [start, end, exStart, exEnd].filter((p) => p !== undefined);
    if (!title.trim() || !start || !end) return setError(tr("Fill in the title, first page and last page."));
    if (all.some((p) => !Number.isInteger(p) || p < 1 || p > book.totalPages)) return setError(printed ? tr("One of these printed pages is not in this PDF.") : tr("Pages must be between 1 and {0}.", book.totalPages));
    if (end < start) return setError(tr("The last page comes before the first page."));
    if (exStart && (exStart < start || exEnd! < exStart)) return setError(tr("The exercise pages must come after the chapter starts."));
    const fields = { title: title.trim(), startPage: start, endPage: end, exerciseStart: exStart, exerciseEnd: exEnd, deadline: deadline || undefined };
    if (chapter) await db.chapters.update(chapter.id, fields);
    else await db.chapters.add(newChapter({ id: uid(), bookId: book.id, subjectId: book.subjectId, order, ...fields }));
    toast.success(chapter ? tr("Chapter saved") : tr("Chapter added"));
    close();
  };
  const page = (key: keyof typeof pages) => ({ type: "number", min: 1, value: pages[key], onChange: (e: { target: { value: string } }) => setPages({ ...pages, [key]: e.target.value }) });

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && close()}
      title={chapter ? tr("Edit chapter") : tr("Add a chapter")}
      footer={<><Button variant="soft" onClick={close}>{tr("Cancel")}</Button><Button type="submit" form="chapter-form">{chapter ? tr("Save chapter") : tr("Add chapter")}</Button></>}
    >
      <form id="chapter-form" onSubmit={submit} className="grid grid-cols-2 gap-4">
        <Field label={tr("Title, in English or Urdu")} className="col-span-2"><Input dir="auto" required maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
        <label className="col-span-2 flex items-center gap-2.5 text-sm font-medium">
          <input type="checkbox" className="size-4.5 accent-(--accent)" checked={printed} onChange={(e) => setPrinted(e.target.checked)} /> {tr("I am using the page numbers printed in the book")}
        </label>
        <Field label={tr("First page")}><Input required {...page("start")} /></Field>
        <Field label={tr("Last page")}><Input required {...page("end")} /></Field>
        <Field label={tr("Exercise starts")}><Input {...page("exStart")} /></Field>
        <Field label={tr("Exercise ends")}><Input {...page("exEnd")} /></Field>
        <Field label={tr("Finish by")} className="col-span-2" hint={tr("Optional. The planner schedules chapters with a deadline first.")}><Input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></Field>
        {error && <p role="alert" className="col-span-2 text-sm font-medium text-bad">{error}</p>}
      </form>
    </Dialog>
  );
}
