"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Flame, Layers, Pencil, Play, Plus, Shuffle, Trash2 } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { nameOf, tr } from "@/lib/i18n";
import { ReviewDialog } from "@/components/flashcards/review-dialog";
import { EmptyState, PageHeader, PageSkeleton, SubjectBadge, subjectStyle, Text } from "@/components/shared/bits";
import { TargetPicker } from "@/components/shared/target-picker";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Chip, Field, Input, Textarea } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { useChapterMap, useSubjects } from "@/hooks/use-data";
import { dayKey } from "@/lib/dates";
import { formatDay } from "@/lib/format";
import { db } from "@/lib/db";
import { matches } from "@/lib/text";
import { cn, percent, shuffle } from "@/lib/utils";
import { newCard } from "@/services/cards";
import type { Flashcard } from "@/types";

export function FlashcardsView() {
  const linked = useSearchParams().get("subject") ?? "";
  const subjects = useSubjects();
  const chapters = useChapterMap();
  const cards = useLiveQuery(() => db.cards.orderBy("due").toArray(), []);
  const [picked, setPicked] = useState<string>();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "due" | "difficult" | "learned">("all");
  const [editing, setEditing] = useState<Flashcard>();
  const [review, setReview] = useState<Flashcard[]>();
  if (!subjects || !cards) return <PageSkeleton />;
  const subject = picked ?? linked;
  const today = dayKey();
  const deck = cards.filter((c) => !subject || c.subjectId === subject);
  const due = deck.filter((c) => c.due <= today);
  const shown = deck.filter((c) => (filter === "all" || (filter === "due" ? c.due <= today : filter === "difficult" ? c.difficult : c.learned)) && matches(query, c.front, c.back));
  const names = new Map(subjects.map((s) => [s.id, s]));
  const remove = async (card: Flashcard) => {
    await db.cards.delete(card.id);
    toast.success(tr("Card deleted"), { action: { label: tr("Undo"), onClick: () => void db.cards.put(card) } });
  };
  const add = () => setEditing(newCard({ subjectId: subject }));

  return (
    <>
      <PageHeader title={tr("Flashcards")} subtitle={tr("Cards you find hard come back sooner. Easy ones wait longer.")}><Button onClick={add}><Plus /> {tr("New card")}</Button></PageHeader>
      <div className="scroll-thin -mx-4 mb-6 flex gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {[{ id: "", name: tr("All cards"), color: undefined }, ...subjects].map((s) => {
          const own = cards.filter((c) => !s.id || c.subjectId === s.id);
          const waiting = own.filter((c) => c.due <= today).length;
          return (
            <button key={s.id} type="button" aria-pressed={subject === s.id} onClick={() => setPicked(s.id)} style={subjectStyle(s.color)} className={cn("card w-48 shrink-0 p-4 text-start transition hover:shadow-lift", subject === s.id && "border-sub ring-2 ring-sub")}>
              {s.id ? <SubjectBadge subject={names.get(s.id)} /> : <span className="grid size-10 place-items-center rounded-xl bg-sub-soft text-sub-text"><Layers className="size-5" /></span>}
              <span className="mt-3 block truncate font-bold">{nameOf(s)}</span><span className="mb-2 block text-sm text-ink-soft">{tr("{0} cards, {1} due", own.length, waiting)}</span><ProgressBar label={tr("{0} learned", nameOf(s))} value={percent(own.filter((c) => c.learned).length, own.length)} className="h-1.5" />
            </button>
          );
        })}
      </div>
      {deck.length ? (
        <>
          <div className="mb-5 flex flex-wrap items-center gap-2">
            <Button disabled={!due.length} onClick={() => setReview(due)}><Play /> {tr("Review {0} due", due.length)}</Button>
            <Button variant="soft" onClick={() => setReview(shuffle(deck))}><Shuffle /> {tr("Shuffle all")}</Button>
            {deck.some((c) => c.difficult) && <Button variant="soft" onClick={() => setReview(shuffle(deck.filter((c) => c.difficult)))}><Flame /> {tr("Difficult only")}</Button>}
            <Input type="search" dir="auto" aria-label={tr("Search cards")} placeholder={tr("Search cards")} className="h-10 w-full sm:ms-auto sm:w-56" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="mb-4 flex flex-wrap gap-2">{(["all", "due", "difficult", "learned"] as const).map((f) => <Chip key={f} active={filter === f} onClick={() => setFilter(f)}>{{ all: "All", due: "Due", difficult: "Difficult", learned: "Learned" }[f]}</Chip>)}</div>
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((c) => (
              <li key={c.id} style={subjectStyle(names.get(c.subjectId)?.color)} className="card flex flex-col p-4">
                <Text as="p" className="line-clamp-3 font-bold">{c.front}</Text><Text as="p" className="mt-1 line-clamp-3 text-sm text-ink-soft">{c.back || tr("No answer yet. Edit the card to add it.")}</Text>
                <div className="mt-auto flex items-center gap-1 pt-3"><span className="me-auto min-w-0 truncate text-xs text-ink-soft">{c.learned ? tr("Learned") : c.due <= today ? tr("Due now") : tr("Due {0}", formatDay(c.due))}{c.chapterId && chapters.has(c.chapterId) ? <>, <bdi>{chapters.get(c.chapterId)!.title}</bdi></> : ""}</span><Button variant="ghost" size="icon-sm" aria-label={tr("Mark as difficult")} aria-pressed={c.difficult} className={cn(c.difficult && "text-bad")} onClick={() => void db.cards.update(c.id, { difficult: !c.difficult })}><Flame /></Button><Button variant="ghost" size="icon-sm" aria-label={tr("Edit card")} onClick={() => setEditing(c)}><Pencil /></Button><Button variant="ghost" size="icon-sm" aria-label={tr("Delete card")} onClick={() => void remove(c)}><Trash2 /></Button></div>
              </li>
            ))}
          </ul>
          {!shown.length && <EmptyState icon={Layers} title={tr("No cards match")} body={tr("Try another filter or word.")} />}
        </>
      ) : <EmptyState icon={Layers} title={tr("No cards here yet")} body={tr("Write one, or turn a question, a book selection or a study kit entry into a card.")}><Button onClick={add}><Plus /> {tr("New card")}</Button></EmptyState>}
      {editing && <CardDialog key={editing.id} card={editing} onClose={() => setEditing(undefined)} />}
      {review && <ReviewDialog cards={review} onClose={() => setReview(undefined)} />}
    </>
  );
}

function CardDialog({ card, onClose }: { card: Flashcard; onClose: () => void }) {
  const [draft, setDraft] = useState(card);
  const isNew = !card.front;
  const save = async (event: FormEvent) => {
    event.preventDefault();
    await db.cards.put({ ...draft, front: draft.front.trim(), back: draft.back.trim() });
    toast.success(tr("Card saved"));
    onClose();
  };
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()} title={isNew ? tr("New flashcard") : tr("Edit flashcard")} footer={<><Button variant="soft" onClick={onClose}>{tr("Cancel")}</Button><Button type="submit" form="card-form">{tr("Save card")}</Button></>}>
      <form id="card-form" onSubmit={save} className="space-y-4">
        <Field label={tr("Front")}><Textarea autoFocus required placeholder={tr("Question or word")} value={draft.front} onChange={(e) => setDraft({ ...draft, front: e.target.value })} /></Field>
        <Field label={tr("Back")}><Textarea required placeholder={tr("Answer or meaning")} value={draft.back} onChange={(e) => setDraft({ ...draft, back: e.target.value })} /></Field>
        <div className="grid grid-cols-2 gap-3"><TargetPicker required value={draft} onChange={(t) => setDraft({ ...draft, subjectId: t.subjectId ?? "", chapterId: t.chapterId })} /></div>
      </form>
    </Dialog>
  );
}
