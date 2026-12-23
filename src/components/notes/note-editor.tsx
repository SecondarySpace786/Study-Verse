"use client";

import { TaskItem, TaskList } from "@tiptap/extension-list";
import Image from "@tiptap/extension-image";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading1, Heading2, ImagePlus, Italic, List, ListChecks, ListOrdered, Quote, Redo2, Strikethrough, Underline, Undo2, type LucideIcon } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { imageToDataUrl } from "@/services/notes";
import type { Note } from "@/types";

interface NoteEditorProps {
  html: string;
  dir: Note["dir"];
  onChange: (html: string, text: string) => void;
  autoFocus?: boolean;
  className?: string;
}

export function NoteEditor({ html, dir, onChange, autoFocus, className }: NoteEditorProps) {
  const editor = useEditor(
    {
      extensions: [StarterKit.configure({ link: { openOnClick: false } }), TaskList, TaskItem.configure({ nested: true }), Image.configure({ allowBase64: true })],
      content: html,
      textDirection: dir,
      immediatelyRender: false,
      autofocus: autoFocus ? "end" : false,
      editorProps: { attributes: { class: "note-body", dir, "aria-label": "Note text", role: "textbox", "aria-multiline": "true" } },
      onUpdate: ({ editor: current }) => onChange(current.getHTML(), current.getText({ blockSeparator: "\n" })),
    },
    [dir],
  );
  if (!editor) return <div className="skeleton h-48" />;
  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <FormatBar editor={editor} />
      <EditorContent editor={editor} className="min-h-0 flex-1 pt-3" />
    </div>
  );
}

function FormatBar({ editor }: { editor: Editor }) {
  const picker = useRef<HTMLInputElement>(null);
  const active = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e.isActive("bold"), italic: e.isActive("italic"), underline: e.isActive("underline"), strike: e.isActive("strike"), h1: e.isActive("heading", { level: 1 }), h2: e.isActive("heading", { level: 2 }),
      bullets: e.isActive("bulletList"), numbers: e.isActive("orderedList"), tasks: e.isActive("taskList"), quote: e.isActive("blockquote"), undo: e.can().undo(), redo: e.can().redo(),
    }),
  });
  const run = () => editor.chain().focus();
  const buttons: { label: string; icon: LucideIcon; on?: boolean; disabled?: boolean; act: () => void }[] = [
    { label: tr("Heading"), icon: Heading1, on: active.h1, act: () => run().toggleHeading({ level: 1 }).run() },
    { label: tr("Subheading"), icon: Heading2, on: active.h2, act: () => run().toggleHeading({ level: 2 }).run() },
    { label: tr("Bold"), icon: Bold, on: active.bold, act: () => run().toggleBold().run() },
    { label: tr("Italic"), icon: Italic, on: active.italic, act: () => run().toggleItalic().run() },
    { label: tr("Underline"), icon: Underline, on: active.underline, act: () => run().toggleUnderline().run() },
    { label: tr("Strikethrough"), icon: Strikethrough, on: active.strike, act: () => run().toggleStrike().run() },
    { label: tr("Bullet list"), icon: List, on: active.bullets, act: () => run().toggleBulletList().run() },
    { label: tr("Numbered list"), icon: ListOrdered, on: active.numbers, act: () => run().toggleOrderedList().run() },
    { label: tr("Checklist"), icon: ListChecks, on: active.tasks, act: () => run().toggleTaskList().run() },
    { label: tr("Quote"), icon: Quote, on: active.quote, act: () => run().toggleBlockquote().run() },
    { label: tr("Undo"), icon: Undo2, disabled: !active.undo, act: () => run().undo().run() },
    { label: tr("Redo"), icon: Redo2, disabled: !active.redo, act: () => run().redo().run() },
  ];
  const insert = async (file: File | undefined) => {
    if (!file) return;
    try {
      run().setImage({ src: await imageToDataUrl(file), alt: file.name }).run();
    } catch {
      toast.error(tr("That file is not a picture this browser can open."));
    }
  };
  return (
    <div role="toolbar" aria-label={tr("Text formatting")} className="scroll-thin flex shrink-0 gap-0.5 overflow-x-auto border-b pb-2">
      {buttons.map(({ label, icon: Icon, on, disabled, act }) => (
        <button key={label} type="button" title={tr(label)} aria-label={tr(label)} aria-pressed={on} disabled={disabled} onPointerDown={(e) => e.preventDefault()} onClick={act} className={cn("grid size-9 shrink-0 place-items-center rounded-lg text-ink-soft transition hover:bg-muted hover:text-ink disabled:opacity-35", on && "bg-sub-soft text-sub-text")}>
          <Icon className="size-4" />
        </button>
      ))}
      <button type="button" title={tr("Insert picture")} aria-label={tr("Insert picture")} onClick={() => picker.current?.click()} className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-soft transition hover:bg-muted hover:text-ink"><ImagePlus className="size-4" /></button>
      <input ref={picker} type="file" accept="image/*" hidden onChange={(e) => { void insert(e.target.files?.[0]); e.target.value = ""; }} />
    </div>
  );
}
