"use client";

import { ImagePlus, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { nameOf, tr } from "@/lib/i18n";
import { BookCover } from "@/components/books/cover";
import { PdfDrop } from "@/components/books/pdf-drop";
import { openBookEditor, useBookEditor } from "@/components/books/use-book-actions";
import { subjectStyle } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Switch, Textarea } from "@/components/ui/fields";
import { CUSTOM_COLORS } from "@/data/subjects";
import { useSubjects } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { bookHref, readerHref } from "@/lib/links";
import { cn, uid } from "@/lib/utils";
import { createBook, findDuplicate, replacePdf, type InspectedPdf } from "@/services/books";
import type { Book, BookKind, Subject } from "@/types";

const NEW_SUBJECT = "new";

function blankBook(kind: BookKind, subjectId: string): Book {
  return {
    id: uid(), subjectId, kind, title: "", titleUr: "", titleRoman: "", klass: "11th Class (FA Part 1)", board: "Punjab Board", medium: "Urdu", session: "", edition: "", author: "", description: "", category: "",
    totalPages: 0, anchors: [[1, 1]], hasFile: false, order: Date.now(), archived: false, favorite: false, bookmarked: false, lastPage: 1, readPages: [], createdAt: Date.now(),
  };
}

export function BookEditor() {
  const mode = useBookEditor((s) => s.mode);
  const subjects = useSubjects();
  if (!mode || !subjects) return null;
  if (mode.type === "replace") return <ReplaceDialog key={mode.book.id} book={mode.book} />;
  const book = mode.type === "edit" ? mode.book : blankBook(mode.kind, mode.subjectId ?? subjects[0]?.id ?? NEW_SUBJECT);
  return <DetailsDialog key={book.id} initial={book} subjects={subjects} isNew={mode.type === "add"} />;
}

const close = () => openBookEditor(null);

function DetailsDialog({ initial, subjects, isNew }: { initial: Book; subjects: Subject[]; isNew: boolean }) {
  const router = useRouter();
  const coverInput = useRef<HTMLInputElement>(null);
  const [book, setBook] = useState(initial);
  const [upload, setUpload] = useState<{ file: File; pdf: InspectedPdf }>();
  const [useChapters, setUseChapters] = useState(true);
  const [customSubject, setCustomSubject] = useState({ name: "", nameUr: "" });
  const [firstPage, setFirstPage] = useState(initial.anchors[0]?.[0] ?? 1);
  const [saving, setSaving] = useState(false);
  const paper = book.kind === "paper";
  const change = (changes: Partial<Book>) => setBook((b) => ({ ...b, ...changes }));
  const text = (key: "title" | "titleUr" | "titleRoman" | "klass" | "board" | "medium" | "session" | "edition" | "author" | "category") => ({
    value: book[key] ?? "",
    onChange: (e: { target: { value: string } }) => change({ [key]: e.target.value }),
  });
  const subject = subjects.find((s) => s.id === book.subjectId);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!book.title.trim()) return void toast.error(tr("Give the book a title."));
    if (isNew && !upload) return void toast.error(tr("Add the PDF first."));
    setSaving(true);
    try {
      const duplicate = isNew && (await findDuplicate(book.title, upload!.pdf.fingerprint, upload!.file.size));
      if (duplicate && !(await confirm({ title: tr("You may already have this book"), body: tr("“{0}” has the same file or title. Add this one as a second copy?", nameOf(duplicate)), action: tr("Add anyway") }))) return;

      let subjectId = book.subjectId;
      if (subjectId === NEW_SUBJECT) {
        if (!customSubject.name.trim()) return void toast.error(tr("Name the new subject."));
        subjectId = uid();
        await db.subjects.add({ id: subjectId, name: customSubject.name.trim(), nameUr: customSubject.nameUr.trim(), color: book.color ?? CUSTOM_COLORS[0], icon: "notebook", order: subjects.length, custom: true });
      }
      const next: Book = { ...book, subjectId, title: book.title.trim() };
      if (firstPage !== initial.anchors[0]?.[0]) next.anchors = [[firstPage, 1]];

      if (isNew) {
        const { file, pdf } = upload!;
        await createBook({ ...next, hasFile: true, totalPages: pdf.totalPages, fingerprint: pdf.fingerprint, fileSize: file.size }, file, useChapters && !paper ? pdf.chapters : []);
        toast.success(tr("{0} added", nameOf(next)), { action: { label: tr("Open"), onClick: () => router.push(paper ? readerHref(next.id) : bookHref(next.id)) } });
      } else {
        const { title, titleUr, titleRoman, klass, board, medium, session, edition, author, description, category, color, cover, coverUrl, anchors } = next;
        await db.transaction("rw", [db.books, db.chapters, db.questions, db.bookmarks], async () => {
          await db.books.update(book.id, { subjectId, title, titleUr, titleRoman, klass, board, medium, session, edition, author, description, category, color, cover, coverUrl, anchors });
          if (subjectId !== initial.subjectId) {
            await db.chapters.where({ bookId: book.id }).modify({ subjectId });
            await db.questions.where({ bookId: book.id }).modify({ subjectId });
            await db.bookmarks.where({ bookId: book.id }).modify({ subjectId });
          }
        });
        toast.success(tr("Details saved"));
      }
      close();
    } catch (error) {
      console.error(error);
      toast.error(tr("The book could not be saved"), { description: tr("This device may be out of storage. Free some space and try again.") });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !saving && close()}
      wide
      title={isNew ? (paper ? tr("Add a past paper") : tr("Add a book")) : tr("Edit details")}
      footer={
        <>
          <Button variant="soft" onClick={close} disabled={saving}>{tr("Cancel")}</Button>
          <Button type="submit" form="book-form" disabled={saving || (isNew && !upload)}>{saving ? tr("Saving…") : isNew ? tr("Add to library") : tr("Save details")}</Button>
        </>
      }
    >
      <form id="book-form" onSubmit={save} className="space-y-6" style={subjectStyle(book.color ?? subject?.color)}>
        {isNew && (
          <PdfDrop
            onReady={(file, pdf) => {
              setUpload({ file, pdf });
              change({ cover: pdf.cover, totalPages: pdf.totalPages, title: book.title || file.name.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ") });
            }}
          />
        )}
        <div className="flex flex-col gap-6 sm:flex-row">
          <div className="mx-auto w-36 shrink-0 text-center sm:mx-0">
            <BookCover book={book} subject={subject} />
            <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => coverInput.current?.click()}><ImagePlus /> {tr("Change cover")}</Button>
            {upload && book.cover !== upload.pdf.cover && (
              <Button variant="ghost" size="sm" className="mt-1 w-full" onClick={() => change({ cover: upload.pdf.cover })}><RotateCcw /> {tr("Use first page")}</Button>
            )}
            {book.totalPages > 0 && <p className="mt-2 text-xs font-medium text-ink-soft">{tr("{0} pages", book.totalPages)}</p>}
            <input
              ref={coverInput}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              hidden
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file?.type.startsWith("image/")) change({ cover: file });
                else if (file) toast.error(tr("Choose a PNG, JPEG or WebP image."));
              }}
            />
          </div>
          <div className="grid grid-cols-1 min-w-0 flex-1 gap-4 sm:grid-cols-2">
            <Field label={paper ? tr("Paper title") : tr("Title in English")} className={paper ? "sm:col-span-2" : ""}><Input required maxLength={120} {...text("title")} /></Field>
            {!paper && <Field label={tr("Title in Urdu")}><Input dir="rtl" className="urdu" maxLength={120} {...text("titleUr")} /></Field>}
            {!paper && <Field label={tr("Title in Roman Urdu")}><Input maxLength={120} {...text("titleRoman")} /></Field>}
            <Field label={tr("Subject")}>
              <Select value={book.subjectId} onChange={(e) => change({ subjectId: e.target.value })}>
                {subjects.map((s) => <option key={s.id} value={s.id}>{nameOf(s)}</option>)}
                <option value={NEW_SUBJECT}>{tr("Add a new subject…")}</option>
              </Select>
            </Field>
            {paper ? (
              <Field label={tr("Year")}><Input inputMode="numeric" placeholder="2025" {...text("session")} /></Field>
            ) : (
              <Field label={tr("Category")} hint={tr("Optional group, such as Notes or Guides")}><Input maxLength={40} {...text("category")} /></Field>
            )}
            {book.subjectId === NEW_SUBJECT && (
              <>
                <Field label={tr("New subject name")}><Input required value={customSubject.name} onChange={(e) => setCustomSubject({ ...customSubject, name: e.target.value })} /></Field>
                <Field label={tr("Subject name in Urdu")}><Input dir="rtl" className="urdu" value={customSubject.nameUr} onChange={(e) => setCustomSubject({ ...customSubject, nameUr: e.target.value })} /></Field>
              </>
            )}
            <Field label={tr("Class")}><Input {...text("klass")} /></Field>
            <Field label={tr("Education board")}><Input {...text("board")} /></Field>
            {!paper && (
              <>
                <Field label={tr("Medium")}><Input {...text("medium")} /></Field>
                <Field label={tr("Academic session")}><Input placeholder="2026–27" {...text("session")} /></Field>
                <Field label={tr("Edition")}><Input {...text("edition")} /></Field>
                <Field label={tr("Author")}><Input {...text("author")} /></Field>
                <Field label={tr("Printed page 1 is PDF page")} hint={tr("Lets you jump by the page numbers printed in the book")}>
                  <Input type="number" min={1} max={book.totalPages || undefined} value={firstPage} onChange={(e) => setFirstPage(Math.max(1, Number(e.target.value)))} />
                </Field>
              </>
            )}
            <div>
              <span className="mb-1.5 block text-sm font-semibold">{tr("Colour")}</span>
              <div className="flex flex-wrap gap-2 pt-1.5">
                {CUSTOM_COLORS.map((color) => (
                  <button key={color} type="button" aria-label={tr("Colour {0}", color)} aria-pressed={(book.color ?? subject?.color) === color} onClick={() => change({ color })} style={{ background: color }} className={cn("size-8 rounded-full ring-offset-2 ring-offset-raised transition hover:scale-110", (book.color ?? subject?.color) === color && "ring-2 ring-ink")} />
                ))}
              </div>
            </div>
            {!paper && <Field label={tr("Description")} className="sm:col-span-2"><Textarea value={book.description} onChange={(e) => change({ description: e.target.value })} /></Field>}
            {upload && !paper && upload.pdf.chapters.length > 0 && (
              <div className="rounded-2xl border px-4 py-1 sm:col-span-2">
                <Switch label={tr("Use the {0} chapters found in this PDF", upload.pdf.chapters.length)} hint={tr("You can rename, move or remove them later")} checked={useChapters} onChange={setUseChapters} />
              </div>
            )}
            {upload && !paper && !upload.pdf.chapters.length && <p className="text-sm text-ink-soft sm:col-span-2">{tr("No chapter list was found in this PDF. You can add chapters on the book page.")}</p>}
          </div>
        </div>
      </form>
    </Dialog>
  );
}

function ReplaceDialog({ book }: { book: Book }) {
  const [upload, setUpload] = useState<{ file: File; pdf: InspectedPdf }>();
  const [keep, setKeep] = useState(false);
  const [saving, setSaving] = useState(false);
  const hadPdf = book.totalPages > 0;
  const same = upload?.pdf.totalPages === book.totalPages;

  const save = async () => {
    if (!upload) return;
    if (hadPdf && !keep && !(await confirm({ title: tr("Start this book fresh?"), body: tr("Its chapters, highlights, bookmarks and reading progress will be replaced. Notes and questions stay."), action: tr("Replace PDF"), danger: true }))) return;
    setSaving(true);
    try {
      await replacePdf(book, upload.file, upload.pdf, hadPdf && keep);
      toast.success(hadPdf ? tr("PDF replaced") : tr("PDF added"));
      close();
    } catch (error) {
      console.error(error);
      toast.error(tr("The PDF could not be saved"), { description: tr("This device may be out of storage.") });
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !saving && close()}
      title={hadPdf ? tr("Replace the PDF of {0}", nameOf(book)) : tr("Add a PDF for {0}", nameOf(book))}
      footer={
        <>
          <Button variant="soft" onClick={close}>{tr("Cancel")}</Button>
          <Button onClick={save} disabled={!upload || saving}>{saving ? tr("Saving…") : hadPdf ? tr("Replace PDF") : tr("Add PDF")}</Button>
        </>
      }
    >
      <PdfDrop onReady={(file, pdf) => { setUpload({ file, pdf }); setKeep(pdf.totalPages === book.totalPages); }} />
      {upload && (
        <p className="mt-4 text-sm text-ink-soft">
          {tr("{0} pages. {1}", upload.pdf.totalPages, upload.pdf.chapters.length ? tr("{0} chapters found.", upload.pdf.chapters.length) : tr("No chapter list was found inside this PDF."))}
        </p>
      )}
      {upload && hadPdf && (
        <div className="mt-3 rounded-2xl border px-4 py-1">
          <Switch
            label={tr("Keep chapters, highlights and progress")}
            hint={same ? tr("Both PDFs have the same number of pages") : tr("Page counts differ ({0} and {1}), so chapter links may be off", book.totalPages, upload.pdf.totalPages)}
            checked={keep}
            onChange={setKeep}
          />
        </div>
      )}
    </Dialog>
  );
}
