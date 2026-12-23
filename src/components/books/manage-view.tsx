"use client";

import { ArrowDown, ArrowUp, FileUp, MoreVertical, Pencil, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { nameOf, otherNameOf, tr } from "@/lib/i18n";
import { BookEditor } from "@/components/books/book-editor";
import { BookCover } from "@/components/books/cover";
import { openBookEditor, useBookActions } from "@/components/books/use-book-actions";
import { PageHeader, PageSkeleton, SubjectBadge, subjectStyle } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Segmented } from "@/components/ui/fields";
import { Menu } from "@/components/ui/menu";
import { CUSTOM_COLORS } from "@/data/subjects";
import { useBooks, useChapters, useSubjects } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { bookHref } from "@/lib/links";
import { cn, formatBytes, uid } from "@/lib/utils";
import { reorder } from "@/services/books";
import type { Book, Subject } from "@/types";

export function ManageView() {
  const active = useBooks();
  const archived = useBooks("textbook", true);
  const chapters = useChapters();
  const subjects = useSubjects();
  const actions = useBookActions();
  const [tab, setTab] = useState<"active" | "archived" | "subjects">("active");
  const [editing, setEditing] = useState<Subject>();
  if (!active || !archived || !chapters || !subjects) return <PageSkeleton />;
  const books = tab === "archived" ? archived : active;
  const move = (index: number, step: number) => {
    const ids = active.map((b) => b.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    void reorder("books", ids);
  };
  const addSubject = () => setEditing({ id: uid(), name: "", nameUr: "", color: CUSTOM_COLORS[0], icon: "notebook", order: subjects.length, custom: true });

  return (
    <>
      <PageHeader title={tr("Manage Books")}><Button variant="soft" onClick={addSubject}><Plus /> {tr("New subject")}</Button><Button onClick={() => openBookEditor({ type: "add", kind: "textbook" })}><FileUp /> {tr("Add book")}</Button></PageHeader>
      <Segmented className="mb-5" label={tr("Show")} value={tab} onChange={setTab} options={[{ value: "active", label: tr("Books {0}", active.length) }, { value: "archived", label: tr("Archived {0}", archived.length) }, { value: "subjects", label: tr("Subjects {0}", subjects.length) }]} />
      {tab === "subjects" ? (
        <ul className="card divide-y">{subjects.map((s) => <SubjectRow key={s.id} subject={s} count={[...active, ...archived].filter((b) => b.subjectId === s.id).length} onEdit={() => setEditing(s)} />)}</ul>
      ) : books.length ? (
        <ul className="card divide-y">
          {books.map((b, index) => (
            <li key={b.id} style={subjectStyle(b.color ?? subjects.find((s) => s.id === b.subjectId)?.color)} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:p-4">
              <BookCover book={b} subject={subjects.find((s) => s.id === b.subjectId)} className="w-12 shrink-0" />
              <div className="min-w-0 flex-1 basis-48"><Link href={bookHref(b.id)} className="block truncate font-bold hover:underline">{nameOf(b)}</Link><p className="text-sm text-ink-soft">{describe(b, chapters.filter((c) => c.bookId === b.id).length)}</p></div>
              <div className="flex items-center gap-1">
                {tab === "active" && <><Button variant="ghost" size="icon-sm" aria-label={tr("Move {0} up", nameOf(b))} disabled={!index} onClick={() => move(index, -1)}><ArrowUp /></Button><Button variant="ghost" size="icon-sm" aria-label={tr("Move {0} down", nameOf(b))} disabled={index === books.length - 1} onClick={() => move(index, 1)}><ArrowDown /></Button></>}
                <Button variant="ghost" size="icon-sm" aria-label={tr("Edit {0}", nameOf(b))} onClick={() => openBookEditor({ type: "edit", book: b })}><Pencil /></Button>
                <Button variant="outline" size="sm" onClick={() => openBookEditor({ type: "replace", book: b })}><FileUp /> {b.totalPages ? tr("Replace PDF") : tr("Add PDF")}</Button>
                <Menu trigger={<Button variant="ghost" size="icon-sm" aria-label={tr("More actions for {0}", nameOf(b))}><MoreVertical /></Button>} actions={actions(b)} />
              </div>
            </li>
          ))}
        </ul>
      ) : <p className="card p-8 text-center text-ink-soft">{tab === "archived" ? tr("No archived books. Archiving hides a book without deleting anything.") : tr("No books yet.")}</p>}
      <BookEditor />
      {editing && <SubjectDialog key={editing.id} subject={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}

function describe(book: Book, chapters: number): string {
  if (!book.totalPages) return "PDF not added";
  const size = book.hasFile ? `, ${book.fileSize ? formatBytes(book.fileSize) : ""} on this device` : ", saved here on first open";
  return `${book.totalPages} pages, ${chapters} chapters${size}`;
}

function SubjectRow({ subject, count, onEdit }: { subject: Subject; count: number; onEdit: () => void }) {
  const remove = async () => {
    if (!(await confirm({ title: tr("Delete {0}?", nameOf(subject)), body: tr("Its questions, flashcards and study kit are deleted too. Notes stay."), action: tr("Delete subject"), danger: true }))) return;
    await db.transaction("rw", [db.subjects, db.questions, db.cards, db.kit, db.exams, db.tasks], async () => {
      await db.subjects.delete(subject.id);
      for (const table of [db.questions, db.cards, db.kit, db.exams, db.tasks]) await db.table(table.name).where({ subjectId: subject.id }).delete();
    });
    toast.success(tr("Subject deleted"));
  };
  return <li className="flex items-center gap-4 p-4"><SubjectBadge subject={subject} /><div className="min-w-0 flex-1"><p className="truncate font-bold">{nameOf(subject)}</p><p lang="ur" dir="rtl" className="urdu w-fit text-sm text-ink-soft">{otherNameOf(subject)}</p></div><span className="text-sm text-ink-soft">{count} {count === 1 ? tr("book") : tr("books")}</span><Button variant="ghost" size="icon-sm" aria-label={tr("Edit {0}", nameOf(subject))} onClick={onEdit}><Pencil /></Button>{subject.custom && !count && <Button variant="ghost" size="icon-sm" aria-label={tr("Delete {0}", nameOf(subject))} onClick={() => void remove()}><Trash2 /></Button>}</li>;
}

function SubjectDialog({ subject, onClose }: { subject: Subject; onClose: () => void }) {
  const [draft, setDraft] = useState(subject);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    await db.subjects.put({ ...draft, name: draft.name.trim(), nameUr: draft.nameUr.trim() });
    toast.success(tr("Subject saved"));
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={subject.name ? tr("Edit subject") : tr("New subject")} footer={<><Button variant="soft" onClick={onClose}>{tr("Cancel")}</Button><Button type="submit" form="subject-form">{tr("Save subject")}</Button></>}>
      <form id="subject-form" onSubmit={save} className="space-y-4">
        <Field label={tr("Name in English")}><Input required maxLength={80} value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} /></Field>
        <Field label={tr("Name in Urdu")}><Input dir="rtl" className="urdu" value={draft.nameUr} onChange={(e) => setDraft({ ...draft, nameUr: e.target.value })} /></Field>
        <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={tr("Subject colour")}>{CUSTOM_COLORS.map((c) => <button key={c} type="button" role="radio" aria-checked={draft.color === c} aria-label={tr("Colour {0}", c)} onClick={() => setDraft({ ...draft, color: c })} style={{ background: c }} className={cn("size-9 rounded-full ring-offset-2 ring-offset-raised", draft.color === c && "ring-2 ring-ink")} />)}</div>
      </form>
    </Dialog>
  );
}
