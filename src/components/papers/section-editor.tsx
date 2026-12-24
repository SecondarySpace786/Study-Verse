"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical, RefreshCw, Trash2, X } from "lucide-react";
import { tr } from "@/lib/i18n";
import { Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import type { PaperSection, Question } from "@/types";

interface Props {
  section: PaperSection;
  onChange: (section: PaperSection) => void;
  onReplace: (question: Question) => void;
  onRemove: () => void;
}

export function SectionEditor({ section, onChange, onReplace, onRemove }: Props) {
  const sensors = useSensors(useSensor(PointerSensor), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const ids = section.questions.map((q) => q.id);
  const move = ({ active, over }: DragEndEvent) => {
    if (over) onChange({ ...section, questions: arrayMove(section.questions, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))) });
  };
  const number = (label: string, key: "attempt" | "marksEach" | "answerLines") => (
    <Field label={label} className="w-28"><Input type="number" min={0} value={section[key]} onChange={(e) => onChange({ ...section, [key]: Math.max(0, Number(e.target.value)) })} /></Field>
  );

  return (
    <section className="card space-y-3 p-4">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Section title" className="min-w-48 flex-1"><Input dir="auto" value={section.title} onChange={(e) => onChange({ ...section, title: e.target.value })} /></Field>
        {number("Attempt", "attempt")}
        {number("Marks each", "marksEach")}
        {number("Answer lines", "answerLines")}
        <Button variant="ghost" size="icon" aria-label={tr("Remove section")} onClick={onRemove}><Trash2 /></Button>
      </div>
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={move}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          <ul className="divide-y">
            {section.questions.map((question) => <Row key={question.id} question={question} onReplace={() => onReplace(question)} onRemove={() => onChange({ ...section, questions: section.questions.filter((q) => q.id !== question.id) })} />)}
          </ul>
        </SortableContext>
      </DndContext>
      {!section.questions.length && <p className="text-sm text-ink-soft">{tr("No questions in this section.")}</p>}
    </section>
  );
}

function Row({ question, onReplace, onRemove }: { question: Question; onReplace: () => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: question.id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className="flex items-center gap-2 bg-surface py-2">
      <button type="button" aria-label={tr("Drag to reorder")} className="cursor-grab touch-none text-ink-faint" {...attributes} {...listeners}><GripVertical className="size-4" /></button>
      <Text className="min-w-0 flex-1 truncate text-sm">{question.text}</Text>
      <Button variant="ghost" size="icon-sm" aria-label={tr("Replace question")} onClick={onReplace}><RefreshCw /></Button>
      <Button variant="ghost" size="icon-sm" aria-label={tr("Remove question")} onClick={onRemove}><X /></Button>
    </li>
  );
}
