"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { ArrowLeft, BookOpen, Download, FileText, Heart, Paperclip, Pin, Printer, Trash2, X } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { TargetPicker } from "@/components/shared/target-picker";
import { Button } from "@/components/ui/button";
import { Input, Segmented } from "@/components/ui/fields";
import { db } from "@/lib/db";
import { readerHref } from "@/lib/links";
import { hasUrdu } from "@/lib/text";
import { cn, formatBytes, saveBlob, uid } from "@/lib/utils";
import { NOTE_COLORS } from "@/services/notes";
import type { Note } from "@/types";

const NoteEditor = dynamic(() => import("@/components/notes/note-editor").then((m) => m.NoteEditor), { ssr: false, loading: () => <div className="skeleton h-64" /> });
const SAVE_AFTER = 500;

export function NoteForm({ note, onBack }: { note: Note; onBack: () => void }) {
  const [draft, setDraft] = useState(note);
  const [saved, setSaved] = useState(true);
  const [printing, setPrinting] = useState(false);
  const pending = useRef<Partial<Note>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const picker = useRef<HTMLInputElement>(null);
  const files = useLiveQuery(() => db.attachments.where({ noteId: note.id }).toArray(), [note.id]);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    const changes = pending.current;
    if (!Object.keys(changes).length) return;
    pending.current = {};
    await db.notes.update(note.id, { ...changes, updatedAt: Date.now() });
    setSaved(true);
  }, [note.id]);
  useEffect(() => () => void flush(), [flush]);

  const change = (changes: Partial<Note>) => {
    setDraft((d) => ({ ...d, ...changes }));
    pending.current = { ...pending.current, ...changes };
    setSaved(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), SAVE_AFTER);
  };

  const attach = async (list: FileList | null) => {
    for (const file of list ?? []) await db.attachments.add({ id: uid(), noteId: note.id, name: file.name, type: file.type, blob: file });
    if (list?.length) toast.success(list.length === 1 ? tr("File attached") : tr("{0} files attached", list.length));
  };

  useEffect(() => {
    if (!printing) return;
    document.body.classList.add("printing");
    window.print();
    document.body.classList.remove("printing");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the print copy is only needed while the print window is open
    setPrinting(false);
  }, [printing]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-1 border-b px-3 py-2">
        <Button variant="ghost" size="icon-sm" className="lg:hidden" aria-label={tr("Back to notes")} onClick={onBack}><ArrowLeft className="rtl:rotate-180" /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={tr("Pin note")} aria-pressed={draft.pinned} className={cn(draft.pinned && "text-sub-text [&_svg]:fill-current")} onClick={() => change({ pinned: !draft.pinned })}><Pin /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={tr("Favourite note")} aria-pressed={draft.favorite} className={cn(draft.favorite && "text-sub-text [&_svg]:fill-current")} onClick={() => change({ favorite: !draft.favorite })}><Heart /></Button>
        <div className="flex gap-1.5 px-1" role="radiogroup" aria-label={tr("Note colour")}>
          {NOTE_COLORS.map(({ name, value }) => <button key={name} type="button" role="radio" aria-checked={draft.color === value} aria-label={name} title={name} onClick={() => change({ color: value })} style={{ background: value || "var(--muted)" }} className={cn("size-5 rounded-full ring-offset-2 ring-offset-surface", draft.color === value && "ring-2 ring-ink")} />)}
        </div>
        <span className="ms-auto px-1 text-xs text-ink-soft" role="status">{saved ? tr("Saved") : tr("Saving…")}</span>
        <Button variant="ghost" size="icon-sm" aria-label={tr("Attach a file")} onClick={() => picker.current?.click()}><Paperclip /></Button>
        <Button variant="ghost" size="icon-sm" aria-label={tr("Save as PDF or print")} title={tr("Save as PDF or print")} onClick={() => setPrinting(true)}><Printer /></Button>
        <Button
          variant="ghost" size="icon-sm" aria-label={tr("Move to recycle bin")}
          onClick={async () => {
            await flush();
            await db.notes.update(note.id, { deletedAt: Date.now() });
            onBack();
            toast.success(tr("Moved to recycle bin"), { action: { label: tr("Undo"), onClick: () => void db.notes.update(note.id, { deletedAt: undefined }) } });
          }}
        ><Trash2 /></Button>
        <input ref={picker} type="file" multiple accept="image/*,application/pdf" hidden onChange={(e) => { void attach(e.target.files); e.target.value = ""; }} />
      </div>
      <div className="scroll-thin min-h-0 flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
        <input dir="auto" aria-label={tr("Title")} placeholder={tr("Title")} value={draft.title} onChange={(e) => change({ title: e.target.value })} className={cn("w-full bg-transparent font-display text-2xl font-bold outline-none placeholder:text-ink-faint sm:text-3xl", hasUrdu(draft.title) && "urdu font-normal")} />
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_auto]">
          <TargetPicker labels={false} value={draft} onChange={(target) => change({ subjectId: target.subjectId, chapterId: target.chapterId })} />
          <Input dir="auto" aria-label={tr("Tags")} placeholder={tr("Tags, separated by commas")} defaultValue={note.tags.join(", ")} onChange={(e) => change({ tags: [...new Set(e.target.value.split(/[,،]/).map((tag) => tag.trim()).filter(Boolean))] })} />
          <Segmented label={tr("Text direction")} value={draft.dir} onChange={(dir) => change({ dir })} options={[{ value: "auto", label: tr("Auto") }, { value: "ltr", label: tr("EN") }, { value: "rtl", label: "اردو" }]} />
        </div>
        {draft.bookId && draft.page && <Link href={readerHref(draft.bookId, draft.page)} className="inline-flex items-center gap-2 text-sm font-semibold text-accent-text hover:underline"><BookOpen className="size-4" /> {tr("Open PDF page {0}", draft.page)}</Link>}
        <NoteEditor html={draft.html} dir={draft.dir} onChange={(html, text) => change({ html, text })} />
        {!!files?.length && (
          <ul className="grid grid-cols-1 gap-2 border-t pt-4 sm:grid-cols-2">
            {files.map((file) => (
              <li key={file.id} className="flex items-center gap-2 rounded-xl border p-2 ps-3">
                <FileText className="size-4 shrink-0 text-ink-soft" />
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{file.name}</span><span className="text-xs text-ink-soft">{formatBytes(file.blob.size)}</span></span>
                <Button variant="ghost" size="icon-sm" aria-label={tr("Download {0}", file.name)} onClick={() => saveBlob(file.blob, file.name)}><Download /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={tr("Remove {0}", file.name)} onClick={() => { void db.attachments.delete(file.id); toast.success(tr("File removed"), { action: { label: tr("Undo"), onClick: () => void db.attachments.put(file) } }); }}><X /></Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {/* The editor has already reduced this HTML to its own safe set of tags. */}
      {printing && createPortal(<article className="print-only p-8"><h1 dir="auto" className="mb-4 text-3xl font-bold">{draft.title || tr("Untitled note")}</h1><div className="note-body" dir={draft.dir} dangerouslySetInnerHTML={{ __html: draft.html }} /></article>, document.body)}
    </div>
  );
}
