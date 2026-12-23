"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Layers, LoaderCircle, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { EmptyState, Text } from "@/components/shared/bits";
import { TargetPicker, type Target } from "@/components/shared/target-picker";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Chip, Field, Input, Textarea } from "@/components/ui/fields";
import { DEFAULT_KIT, KITS, TENSES, type KitSection } from "@/data/kits";
import { useChapterMap } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { cn, uid } from "@/lib/utils";
import { newCard } from "@/services/cards";
import { lookUpWord } from "@/services/dictionary";
import type { KitEntry } from "@/types";

const newEntry = (subjectId: string, kind: string): KitEntry => ({ id: uid(), subjectId, kind, title: "", body: "", meaning: "", synonyms: "", antonyms: "", createdAt: Date.now() });

export function StudyKit({ subjectId }: { subjectId: string }) {
  const sections = KITS[subjectId] ?? DEFAULT_KIT;
  const chapters = useChapterMap();
  const [kind, setKind] = useState(sections[0].kind);
  const [editing, setEditing] = useState<KitEntry>();
  const entries = useLiveQuery(() => db.kit.where({ subjectId }).reverse().sortBy("createdAt"), [subjectId]);
  const section = sections.find((s) => s.kind === kind);
  const shown = entries?.filter((e) => e.kind === kind) ?? [];
  const add = () => setEditing(newEntry(subjectId, kind));
  const toCard = async (entry: KitEntry) => {
    await db.cards.add(newCard({ subjectId, chapterId: entry.chapterId, front: entry.title, back: entry.meaning || entry.body }));
    toast.success(tr("Flashcard added"));
  };
  const remove = async (entry: KitEntry) => {
    await db.kit.delete(entry.id);
    toast.success(tr("Entry deleted"), { action: { label: tr("Undo"), onClick: () => void db.kit.put(entry) } });
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center gap-2">
        {sections.map((s) => <Chip key={s.kind} active={kind === s.kind} onClick={() => setKind(s.kind)}><Text className="[&.urdu]:leading-[1.9]">{tr(s.label)}</Text><span className="text-xs tabular-nums">{entries?.filter((e) => e.kind === s.kind).length || ""}</span></Chip>)}
        {subjectId === "eng" && <Chip active={kind === "tenses"} onClick={() => setKind("tenses")}>{tr("Tenses")}</Chip>}
        {section && <Button size="sm" variant="sub" className="ms-auto" onClick={add}><Plus /> {tr("Add entry")}</Button>}
      </div>
      {kind === "tenses" ? <TenseTable /> : shown.length ? (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((entry) => (
            <li key={entry.id} className={cn("card flex flex-col p-4", !section?.words && "md:col-span-2 xl:col-span-3")}>
              <Text as="h3" className="text-lg font-bold">{entry.title}</Text>
              {entry.meaning && <Text as="p" className="mt-1">{entry.meaning}</Text>}
              {entry.synonyms && <p className="mt-2 text-sm text-ink-soft" dir="auto"><b className="font-semibold">{tr("Similar:")}</b> {entry.synonyms}</p>}
              {entry.antonyms && <p className="text-sm text-ink-soft" dir="auto"><b className="font-semibold">{tr("Opposite:")}</b> {entry.antonyms}</p>}
              {entry.body && <Text as="p" className="mt-2 whitespace-pre-line leading-relaxed">{entry.body}</Text>}
              <div className="mt-auto flex items-center gap-1 pt-3">
                <Text className="me-auto min-w-0 truncate text-xs text-ink-soft">{chapters.get(entry.chapterId ?? "")?.title ?? ""}</Text>
                <Button variant="ghost" size="icon-sm" aria-label={tr("Make a flashcard")} title={tr("Make a flashcard")} onClick={() => void toCard(entry)}><Layers /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={tr("Edit entry")} onClick={() => setEditing(entry)}><Pencil /></Button>
                <Button variant="ghost" size="icon-sm" aria-label={tr("Delete entry")} onClick={() => void remove(entry)}><Trash2 /></Button>
              </div>
            </li>
          ))}
        </ul>
      ) : section && <EmptyState icon={Sparkles} title={tr(section.label)} body={tr("{0}. Entries can become flashcards in one tap.", tr(section.hint))}><Button variant="sub" onClick={add}><Plus /> {tr("Add entry")}</Button></EmptyState>}
      {editing && section && <EntryDialog key={editing.id} entry={editing} section={section} canLookUp={subjectId === "eng"} onClose={() => setEditing(undefined)} />}
    </div>
  );
}

function TenseTable() {
  return (
    <div className="card overflow-x-auto">
      <table className="w-full min-w-[34rem] text-start">
        <thead><tr className="border-b bg-sub-soft text-sm"><th className="p-3 text-start">{tr("Tense")}</th><th className="p-3 text-start">{tr("Structure")}</th><th className="p-3 text-start">{tr("Example")}</th></tr></thead>
        <tbody>{TENSES.map((t) => <tr key={t.name} className="border-b last:border-0"><th className="p-3 text-start font-semibold">{t.name}</th><td className="p-3 text-ink-soft">{t.form}</td><td className="p-3">{t.example}</td></tr>)}</tbody>
      </table>
    </div>
  );
}

function EntryDialog({ entry, section, canLookUp, onClose }: { entry: KitEntry; section: KitSection; canLookUp: boolean; onClose: () => void }) {
  const [draft, setDraft] = useState(entry);
  const [looking, setLooking] = useState(false);
  const change = (changes: Partial<KitEntry>) => setDraft((d) => ({ ...d, ...changes }));
  const save = async (event: FormEvent) => {
    event.preventDefault();
    await db.kit.put({ ...draft, title: draft.title.trim() });
    toast.success(tr("Entry saved"));
    onClose();
  };
  const lookUp = async () => {
    setLooking(true);
    const found = await lookUpWord(draft.title);
    setLooking(false);
    if (found) change(found);
    else toast.error(tr("No meaning found"), { description: tr("Check the spelling and your internet connection.") });
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={tr(section.label)} description={tr(section.hint)} footer={<><Button variant="soft" onClick={onClose}>{tr("Cancel")}</Button><Button type="submit" form="kit-form">{tr("Save entry")}</Button></>}>
      <form id="kit-form" onSubmit={save} className="space-y-4">
        <Field label={section.words ? tr("Word") : tr("Title")}><Input dir="auto" required autoFocus value={draft.title} onChange={(e) => change({ title: e.target.value })} /></Field>
        {section.words && (
          <>
            {canLookUp && <Button variant="outline" size="sm" disabled={!draft.title.trim() || looking} onClick={() => void lookUp()}>{looking ? <LoaderCircle className="animate-spin" /> : <Sparkles />} {tr("Look up in dictionary")}</Button>}
            <Field label={tr("Meaning")}><Input dir="auto" value={draft.meaning} onChange={(e) => change({ meaning: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3"><Field label={tr("Synonyms")}><Input dir="auto" value={draft.synonyms} onChange={(e) => change({ synonyms: e.target.value })} /></Field><Field label={tr("Antonyms")}><Input dir="auto" value={draft.antonyms} onChange={(e) => change({ antonyms: e.target.value })} /></Field></div>
          </>
        )}
        <Field label={section.words ? tr("Example sentence") : tr("Text")}><Textarea className={section.words ? "min-h-20" : "min-h-44"} value={draft.body} onChange={(e) => change({ body: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><TargetPicker required value={draft} onChange={(t: Target) => change({ chapterId: t.subjectId === entry.subjectId ? t.chapterId : undefined })} /></div>
      </form>
    </Dialog>
  );
}
