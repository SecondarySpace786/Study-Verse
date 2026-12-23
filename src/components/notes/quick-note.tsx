"use client";

import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { TargetPicker, type Target } from "@/components/shared/target-picker";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/fields";
import { createNote } from "@/services/notes";
import { useUi } from "@/stores/ui";

const NoteEditor = dynamic(() => import("@/components/notes/note-editor").then((m) => m.NoteEditor), { ssr: false, loading: () => <div className="skeleton h-48" /> });

export function QuickNote() {
  const context = useUi((s) => s.quickNote);
  return context ? <Form context={context} /> : null;
}

/** Closing keeps whatever was typed, so a note is never lost by accident. */
function Form({ context }: { context: NonNullable<ReturnType<typeof useUi.getState>["quickNote"]> }) {
  const setQuickNote = useUi((s) => s.setQuickNote);
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState<Target>({ subjectId: context.subjectId, chapterId: context.chapterId });
  const body = useRef({ html: "", text: "" });
  const close = async () => {
    setQuickNote(null);
    if (!title.trim() && !body.current.html.replace(/<(?!img)[^>]*>/g, "").trim()) return;
    await createNote({ title: title.trim(), ...body.current, ...target, bookId: context.bookId, page: context.page });
    toast.success(tr("Note saved"));
  };
  return (
    <Dialog open side="end" onOpenChange={(open) => !open && void close()} title={tr("New note")} description={context.page ? tr("Linked to PDF page {0}", context.page) : undefined} footer={<Button onClick={() => void close()}>{tr("Save note")}</Button>}>
      <div className="space-y-4">
        <Input dir="auto" autoFocus placeholder={tr("Title")} aria-label={tr("Title")} value={title} onChange={(e) => setTitle(e.target.value)} className="text-lg font-semibold" />
        <div className="grid grid-cols-2 gap-2"><TargetPicker labels={false} value={target} onChange={setTarget} /></div>
        <NoteEditor html="" dir="auto" onChange={(html, text) => { body.current = { html, text }; }} />
      </div>
    </Dialog>
  );
}
