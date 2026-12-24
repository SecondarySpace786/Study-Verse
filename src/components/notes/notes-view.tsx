"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Heart, NotebookPen, Pin, Plus, RotateCcw, Search, Trash2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { dateLocale, nameOf, tr } from "@/lib/i18n";
import { NoteForm } from "@/components/notes/note-form";
import { EmptyState, PageHeader, PageSkeleton, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm";
import { Input, Segmented, Select } from "@/components/ui/fields";
import { useSubjectMap } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { matches } from "@/lib/text";
import { cn } from "@/lib/utils";
import { createNote, deleteNoteForever } from "@/services/notes";
import type { Note, Subject } from "@/types";

type Filter = "all" | "favorite" | "bin";

export function NotesView() {
  const router = useRouter();
  const selected = useSearchParams().get("id");
  const subjects = useSubjectMap();
  const notes = useLiveQuery(() => db.notes.orderBy("updatedAt").reverse().toArray(), []);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  if (!notes) return <PageSkeleton />;

  const open = (id: string | null) => router.replace(id ? `/notes?id=${id}` : "/notes", { scroll: false });
  const bin = filter === "bin";
  const visible = notes
    .filter((n) => !!n.deletedAt === bin && (filter !== "favorite" || n.favorite) && (!subject || n.subjectId === subject) && matches(query, n.title, n.text, ...n.tags))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned));
  const note = notes.find((n) => n.id === selected && !n.deletedAt);
  const add = async () => {
    setFilter("all");
    open((await createNote({ subjectId: subject || undefined })).id);
  };
  const emptyBin = async () => {
    if (!(await confirm({ title: tr("Empty the recycle bin?"), body: tr("{0} notes and their files will be deleted for good.", visible.length), action: tr("Delete for good"), danger: true }))) return;
    for (const n of visible) await deleteNoteForever(n.id);
  };

  return (
    <>
      <PageHeader title={tr("My Notes")}><Button onClick={() => void add()}><Plus /> {tr("New note")}</Button></PageHeader>
      <div className="grid grid-cols-1 gap-5 lg:h-[calc(100dvh-14rem)] lg:min-h-[32rem] lg:grid-cols-[21rem_minmax(0,1fr)]">
        <aside className={cn("flex min-h-0 flex-col gap-3", note && "max-lg:hidden")}>
          <label className="relative"><Search className="absolute start-3.5 top-3.5 size-4 text-ink-faint" /><Input type="search" dir="auto" className="ps-10" placeholder={tr("Search notes and tags")} aria-label={tr("Search notes")} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
          <Select aria-label={tr("Filter by subject")} value={subject} onChange={(e) => setSubject(e.target.value)}><option value="">{tr("All subjects")}</option>{[...subjects.values()].map((s) => <option key={s.id} value={s.id}>{nameOf(s)}</option>)}</Select>
          <Segmented label={tr("Show")} value={filter} onChange={setFilter} options={[{ value: "all", label: tr("All") }, { value: "favorite", label: tr("Favourites") }, { value: "bin", label: tr("Recycle bin") }]} />
          {bin && visible.length > 0 && <Button variant="outline" size="sm" className="text-bad" onClick={() => void emptyBin()}><Trash2 /> {tr("Empty bin")}</Button>}
          <ul className="scroll-thin min-h-0 flex-1 space-y-2 overflow-y-auto pe-1">
            {visible.map((n) => <NoteRow key={n.id} note={n} active={n.id === selected} subject={subjects.get(n.subjectId ?? "")} onOpen={() => open(n.id)} />)}
          </ul>
          {!visible.length && <EmptyState icon={NotebookPen} title={bin ? tr("The bin is empty") : query || subject || filter !== "all" ? tr("No notes match") : tr("No notes yet")} body={bin ? tr("Deleted notes wait here until you remove them for good.") : tr("Notes save by themselves as you type, in English or Urdu.")} />}
        </aside>
        <section className={cn("card min-h-[32rem] overflow-hidden lg:min-h-0", !note && "max-lg:hidden")}>
          {note ? <NoteForm key={note.id} note={note} onBack={() => open(null)} /> : <div className="grid h-full place-items-center"><EmptyState compact icon={NotebookPen} title={tr("Choose a note")} body={tr("Pick one from the list, or start a new note.")} /></div>}
        </section>
      </div>
    </>
  );
}

function NoteRow({ note, active, subject, onOpen }: { note: Note; active: boolean; subject?: Subject; onOpen: () => void }) {
  const body = (
    <>
      <span className="flex items-center gap-2"><Text className="min-w-0 flex-1 truncate font-semibold">{note.title || tr("Untitled note")}</Text>{note.pinned && <Pin className="size-3.5 fill-current text-ink-faint" />}{note.favorite && <Heart className="size-3.5 fill-current text-ink-faint" />}</span>
      {note.text && <Text className="line-clamp-2 text-sm text-ink-soft">{note.text.slice(0, 160)}</Text>}
      <span className="mt-1.5 flex flex-wrap gap-x-3 text-xs text-ink-soft"><span>{new Date(note.updatedAt).toLocaleDateString(dateLocale(), { day: "numeric", month: "short" })}</span>{subject && <span>{nameOf(subject)}</span>}{note.tags.map((tag) => <span key={tag} dir="auto">#{tag}</span>)}</span>
    </>
  );
  const style = note.color ? { borderInlineStartColor: note.color, borderInlineStartWidth: 5 } : undefined;
  if (!note.deletedAt) return <li><button type="button" onClick={onOpen} aria-current={active || undefined} style={style} className={cn("w-full rounded-2xl border bg-surface p-3.5 text-start transition hover:shadow-card", active && "border-accent bg-accent/6")}>{body}</button></li>;
  return (
    <li style={style} className="rounded-2xl border bg-surface p-3.5">
      {body}
      <div className="mt-2 flex gap-2">
        <Button size="sm" variant="soft" onClick={() => { void db.notes.update(note.id, { deletedAt: undefined }); toast.success(tr("Note restored")); }}><RotateCcw /> {tr("Restore")}</Button>
        <Button size="sm" variant="ghost" className="text-bad" onClick={async () => { if (await confirm({ title: tr("Delete this note for good?"), body: tr("It cannot be restored after this."), action: tr("Delete for good"), danger: true })) await deleteNoteForever(note.id); }}>{tr("Delete for good")}</Button>
      </div>
    </li>
  );
}
