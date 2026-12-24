"use client";

import { Bookmark, Brain, Check, CircleCheckBig, Eye, EyeOff, Flame, Layers, MoreHorizontal, NotebookPen, Pencil, Printer, Sparkles, Star, Trash2, Volume2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { nameOf, tr } from "@/lib/i18n";
import { openQuestionEditor } from "@/components/exercises/question-editor";
import { subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/fields";
import { Menu } from "@/components/ui/menu";
import { db } from "@/lib/db";
import { readerHref } from "@/lib/links";
import { isChoice } from "@/lib/tests";
import { cn } from "@/lib/utils";
import { newCard } from "@/services/cards";
import { speak } from "@/services/speech";
import { useSelection } from "@/stores/selection";
import { askTutor } from "@/stores/tutor";
import type { Question, QuestionOrigin, QuestionType, Subject } from "@/types";

export const TYPE_LABELS: Record<QuestionType, string> = { mcq: "MCQ", short: "Short question", long: "Long question", blank: "Fill in the blank", truefalse: "True or false", matching: "Matching", translation: "Translation", grammar: "Grammar", additional: "Additional" };
export const ORIGIN_LABELS: Record<QuestionOrigin, string> = { textbook: "Textbook exercise", practice: "StudyVerse practice", custom: "Added by me" };

export function answerOf(question: Question): string {
  return isChoice(question) ? (question.correct === undefined ? "" : (question.options[question.correct] ?? "")) : question.answer;
}

export function OptionList({ question, choice, revealed, onChoose }: { question: Question; choice?: number; revealed: boolean; onChoose?: (index: number) => void }) {
  return (
    <div role="radiogroup" aria-label={tr("Options")} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
      {question.options.map((option, index) => {
        const right = revealed && index === question.correct;
        const wrong = revealed && index === choice && !right;
        return (
          <button
            key={index}
            type="button"
            role="radio"
            aria-checked={choice === index}
            disabled={!onChoose}
            onClick={() => onChoose?.(index)}
            className={cn("flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-start transition enabled:hover:border-sub", choice === index && "border-sub bg-sub-soft", right && "border-good bg-good/12", wrong && "border-bad bg-bad/10")}
          >
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold">{right ? <Check className="size-3.5 text-good" /> : wrong ? <X className="size-3.5 text-bad" /> : String.fromCharCode(65 + index)}</span>
            <Text className="min-w-0 flex-1">{option}</Text>
          </button>
        );
      })}
    </div>
  );
}

interface CardProps {
  question: Question;
  number: number;
  subject?: Subject;
  reveal: boolean;
  showSubject?: boolean;
  selected?: boolean;
  onSelect?: () => void;
}

export function QuestionCard({ question, number, subject, reveal, showSubject, selected, onSelect }: CardProps) {
  const router = useRouter();
  const [shown, setShown] = useState<boolean>();
  const [choice, setChoice] = useState<number>();
  const [writing, setWriting] = useState(false);
  const [draft, setDraft] = useState(question.answer);
  const choices = isChoice(question);
  const noKey = choices && question.correct === undefined;
  const open = shown ?? reveal;
  const answer = answerOf(question);
  const flag = (key: "important" | "learned" | "revise" | "difficult") => void db.questions.update(question.id, { [key]: !question[key] } as Partial<Question>);

  const choose = (index: number) => {
    if (noKey) {
      void db.questions.update(question.id, { correct: index });
      toast.success(tr("Saved as the correct answer"));
      return;
    }
    setChoice(index);
    setShown(true);
    if (index !== question.correct) void db.questions.update(question.id, { wrongCount: question.wrongCount + 1 });
  };
  const remove = async () => {
    await db.questions.delete(question.id);
    toast.success(tr("Question deleted"), { action: { label: tr("Undo"), onClick: () => void db.questions.put(question) } });
  };
  const toCard = async () => {
    await db.cards.add(newCard({ subjectId: question.subjectId, chapterId: question.chapterId, front: question.text, back: answer }));
    toast.success(tr("Flashcard added"));
  };

  return (
    <article style={subjectStyle(subject?.color)} className="card p-4 sm:p-5">
      <header className="mb-2 flex items-start gap-1">
        {onSelect && <input type="checkbox" className="me-2 mt-2 size-4 accent-[var(--accent)]" checked={!!selected} onChange={onSelect} aria-label={tr("Select question")} />}
        <p className="flex min-w-0 flex-1 flex-wrap gap-x-3 pt-1.5 text-xs font-medium text-ink-soft">
          <span className="font-bold text-sub-text">{number}</span><span>{tr(TYPE_LABELS[question.type])}</span>{showSubject && subject && <span>{nameOf(subject)}</span>}<span>{tr(ORIGIN_LABELS[question.origin])}</span>
          {question.keyFrom === "ai" && <span className="text-warn">{tr("AI key, unverified")}</span>}
          {question.difficult && <span className="text-bad">{tr("Difficult")}</span>}
          {question.wrongCount > 0 && <span className="text-bad">{tr("Missed {0} {1}", question.wrongCount, question.wrongCount === 1 ? tr("time") : tr("times"))}</span>}
        </p>
        <Flag label={tr("Important")} on={question.important} onClick={() => flag("important")}><Star /></Flag>
        <Flag label={tr("Learned")} on={question.learned} onClick={() => flag("learned")}><CircleCheckBig /></Flag>
        <Flag label={tr("Revise later")} on={question.revise} onClick={() => flag("revise")}><Brain /></Flag>
        <Menu
          trigger={<Button variant="ghost" size="icon-sm" aria-label={tr("More question actions")}><MoreHorizontal /></Button>}
          actions={[
            { label: tr("Edit question"), icon: Pencil, onSelect: () => openQuestionEditor({ question }) },
            { label: tr("Make a flashcard"), icon: Layers, onSelect: () => void toCard() },
            { label: tr("Listen"), icon: Volume2, onSelect: () => speak([question.text, ...question.options, open ? answer : ""].join(". ")) },
            { label: tr("Explain with AI"), icon: Sparkles, onSelect: () => askTutor(question) },
            { label: tr(question.difficult ? "Unmark difficult" : "Mark as difficult"), icon: Flame, onSelect: () => flag("difficult") },
            { label: tr(question.note === undefined ? "Add personal note" : "Edit personal note"), icon: NotebookPen, onSelect: () => void db.questions.update(question.id, { note: question.note ?? "" }) },
            { label: tr("Add to a paper or print"), icon: Printer, onSelect: () => { useSelection.getState().send([question]); router.push("/papers"); } },
            { label: tr("Delete question"), icon: Trash2, onSelect: () => void remove(), danger: true, separated: true },
          ]}
        />
      </header>
      <Text as="p" className="whitespace-pre-line text-[1.05rem] font-semibold leading-relaxed [&.urdu]:font-normal">{question.text}</Text>
      {choices && <div className="mt-3"><OptionList question={question} choice={choice} revealed={open && !noKey} onChoose={choose} />{noKey && <p className="mt-2 text-sm text-ink-soft">{tr("No answer key yet. Tap the correct option to save it.")}</p>}</div>}

      {open && !noKey && (
        <div className="mt-4 rounded-2xl bg-muted/70 p-4">
          {answer ? <><p className="text-xs font-semibold text-ink-soft">{tr("Answer")}</p><Text as="p" className="mt-1 whitespace-pre-line leading-relaxed">{answer}</Text></> : <p className="text-sm text-ink-soft">{tr("No answer written yet.")}</p>}
          {question.explanation && <><p className="mt-3 text-xs font-semibold text-ink-soft">{tr("Explanation")}</p><Text as="p" className="mt-1 whitespace-pre-line leading-relaxed">{question.explanation}</Text></>}
        </div>
      )}
      {question.note !== undefined && <Textarea key={question.note} aria-label={tr("Personal note")} placeholder={tr("Personal note")} className="mt-3 min-h-16" defaultValue={question.note} onBlur={(e) => void db.questions.update(question.id, { note: e.target.value.trim() || undefined })} />}
      {writing && (
        <form className="mt-4 space-y-2" onSubmit={(e) => { e.preventDefault(); void db.questions.update(question.id, { answer: draft.trim() }); setWriting(false); setShown(true); toast.success(tr("Answer saved")); }}>
          <Textarea autoFocus aria-label={tr("My answer")} placeholder={tr("Write the answer in your own words")} className="min-h-32" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <div className="flex gap-2"><Button type="submit" variant="sub" size="sm">{tr("Save answer")}</Button><Button variant="ghost" size="sm" onClick={() => setWriting(false)}>{tr("Cancel")}</Button></div>
        </form>
      )}
      <footer className="mt-4 flex flex-wrap gap-2">
        {!noKey && <Button variant="tint" size="sm" aria-expanded={open} onClick={() => { setShown(!open); if (open) setChoice(undefined); }}>{open ? <EyeOff /> : <Eye />} {open ? tr("Hide answer") : tr("Show answer")}</Button>}
        {!choices && !writing && <Button variant="outline" size="sm" onClick={() => { setDraft(question.answer); setWriting(true); }}><Pencil /> {question.answer ? tr("Edit answer") : tr("Write answer")}</Button>}
        {question.bookId && question.page && <Button variant="ghost" size="sm" asChild><Link href={readerHref(question.bookId, question.page)}><Bookmark /> {tr("Page {0}", question.page)}</Link></Button>}
      </footer>
    </article>
  );
}

function Flag({ label, on, onClick, children }: { label: string; on: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" title={tr(label)} aria-label={tr(label)} aria-pressed={on} onClick={onClick} className={cn("grid size-9 shrink-0 place-items-center rounded-lg text-ink-faint transition hover:bg-muted hover:text-ink [&_svg]:size-4.5", on && "bg-sub-soft text-sub-text")}>{children}</button>;
}
