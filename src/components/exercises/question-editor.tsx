"use client";

import { Plus, X } from "lucide-react";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { tr } from "@/lib/i18n";
import { TargetPicker, type Target } from "@/components/shared/target-picker";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { useChapterMap } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { uid } from "@/lib/utils";
import { QUESTION_TYPES, type Difficulty, type Question, type QuestionOrigin, type QuestionType } from "@/types";

type EditorTarget = { question: Question } | ({ question?: undefined; type?: QuestionType } & Target);
const useEditorStore = create<{ target: EditorTarget | null }>(() => ({ target: null }));
export const openQuestionEditor = (target: EditorTarget) => useEditorStore.setState({ target });

const TYPE_NAMES: Record<QuestionType, string> = { mcq: "MCQ", short: "Short question", long: "Long question", blank: "Fill in the blank", truefalse: "True or false", matching: "Matching", translation: "Translation", grammar: "Grammar", additional: "Additional question" };

export function blankQuestion(fields: Partial<Question> & Pick<Question, "subjectId" | "text" | "type">): Question {
  return { id: uid(), origin: "custom", options: [], answer: "", explanation: "", difficulty: "medium", topic: "", important: false, learned: false, revise: false, wrongCount: 0, createdAt: Date.now(), ...fields };
}

export function QuestionEditor() {
  const target = useEditorStore((s) => s.target);
  return target ? <Form key={target.question?.id ?? "new"} target={target} /> : null;
}

const EMPTY_OPTIONS = ["", "", "", ""];

function Form({ target }: { target: EditorTarget }) {
  const existing = target.question;
  const chapters = useChapterMap();
  const [draft, setDraft] = useState<Question>(() => existing ?? blankQuestion({ subjectId: ("subjectId" in target && target.subjectId) || "", chapterId: "chapterId" in target ? target.chapterId : undefined, text: "", type: ("type" in target && target.type) || "short", options: EMPTY_OPTIONS }));
  const [error, setError] = useState("");
  const close = () => useEditorStore.setState({ target: null });
  const change = (changes: Partial<Question>) => setDraft((d) => ({ ...d, ...changes }));
  const setType = (type: QuestionType) => change({ type, correct: undefined, options: type === "truefalse" ? ["True", "False"] : type === "mcq" ? EMPTY_OPTIONS : [] });

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const filled = draft.options.map((o) => o.trim());
    if (!draft.subjectId) return setError(tr("Choose a subject."));
    if (!draft.text.trim()) return setError(tr("Write the question."));
    if (draft.type === "mcq" && filled.filter(Boolean).length < 2) return setError(tr("Add at least two options."));
    const kept = filled.flatMap((text, index) => (text ? [{ text, index }] : []));
    const correct = kept.findIndex((o) => o.index === draft.correct);
    await db.questions.put({ ...draft, text: draft.text.trim(), options: draft.type === "mcq" || draft.type === "truefalse" ? kept.map((o) => o.text) : [], correct: correct < 0 ? undefined : correct, bookId: chapters.get(draft.chapterId ?? "")?.bookId ?? draft.bookId });
    toast.success(existing ? tr("Question saved") : tr("Question added"));
    close();
  };

  return (
    <Dialog open wide onOpenChange={(open) => !open && close()} title={existing ? tr("Edit question") : tr("Add a question")} footer={<><Button variant="soft" onClick={close}>{tr("Cancel")}</Button><Button type="submit" form="question-form">{existing ? tr("Save question") : tr("Add question")}</Button></>}>
      <form id="question-form" onSubmit={save} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TargetPicker required value={draft} onChange={(t) => change({ subjectId: t.subjectId ?? "", chapterId: t.chapterId })} />
        <Field label={tr("Type")}><Select value={draft.type} onChange={(e) => setType(e.target.value as QuestionType)}>{QUESTION_TYPES.map((type) => <option key={type} value={type}>{tr(TYPE_NAMES[type])}</option>)}</Select></Field>
        <Field label={tr("Where is it from?")}><Select value={draft.origin} onChange={(e) => change({ origin: e.target.value as QuestionOrigin })}><option value="custom">{tr("I wrote it")}</option><option value="textbook">{tr("Textbook exercise")}</option><option value="practice">{tr("Practice material")}</option></Select></Field>
        <Field label={tr("Question")} className="sm:col-span-2"><Textarea required value={draft.text} onChange={(e) => change({ text: e.target.value })} /></Field>
        {(draft.type === "mcq" || draft.type === "truefalse") && (
          <fieldset className="space-y-2 sm:col-span-2">
            <legend className="mb-1.5 text-sm font-semibold">{tr("Options. Select the correct one.")}</legend>
            {draft.options.map((option, index) => (
              <div key={index} className="flex items-center gap-3">
                <input type="radio" name="correct" aria-label={tr("Option {0} is correct", index + 1)} className="size-5 accent-(--good)" checked={draft.correct === index} onChange={() => change({ correct: index })} />
                <Input dir="auto" aria-label={tr("Option {0}", index + 1)} readOnly={draft.type === "truefalse"} value={option} onChange={(e) => change({ options: draft.options.map((o, i) => (i === index ? e.target.value : o)) })} />
                {draft.type === "mcq" && draft.options.length > 2 && <Button variant="ghost" size="icon-sm" aria-label={tr("Remove option {0}", index + 1)} onClick={() => change({ options: draft.options.filter((_, i) => i !== index), correct: draft.correct === index ? undefined : draft.correct !== undefined && draft.correct > index ? draft.correct - 1 : draft.correct })}><X /></Button>}
              </div>
            ))}
            {draft.type === "mcq" && draft.options.length < 6 && <Button variant="ghost" size="sm" onClick={() => change({ options: [...draft.options, ""] })}><Plus /> {tr("Add option")}</Button>}
          </fieldset>
        )}
        {draft.type !== "mcq" && draft.type !== "truefalse" && <Field label={tr("Answer")} className="sm:col-span-2"><Textarea value={draft.answer} onChange={(e) => change({ answer: e.target.value })} /></Field>}
        <Field label={tr("My explanation")} className="sm:col-span-2"><Textarea className="min-h-20" value={draft.explanation} onChange={(e) => change({ explanation: e.target.value })} /></Field>
        <Field label={tr("Topic")}><Input dir="auto" value={draft.topic} onChange={(e) => change({ topic: e.target.value })} /></Field>
        <Field label={tr("Difficulty")}><Select value={draft.difficulty} onChange={(e) => change({ difficulty: e.target.value as Difficulty })}><option value="easy">{tr("Easy")}</option><option value="medium">{tr("Medium")}</option><option value="hard">{tr("Hard")}</option></Select></Field>
        {error && <p role="alert" className="text-sm font-medium text-bad sm:col-span-2">{error}</p>}
      </form>
    </Dialog>
  );
}
