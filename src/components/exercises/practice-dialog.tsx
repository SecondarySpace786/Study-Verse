"use client";

import { Brain, CircleCheckBig } from "lucide-react";
import { useEffect, useState } from "react";
import { tr } from "@/lib/i18n";
import { answerOf, OptionList } from "@/components/exercises/question-card";
import { Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { db } from "@/lib/db";
import { isChoice } from "@/lib/tests";
import { setStudyContext } from "@/services/study-time";
import type { Question } from "@/types";

/** Works through a fixed list one question at a time, so marking one does not reshuffle the rest. */
export function PracticeDialog({ questions, onClose }: { questions: Question[]; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [learned, setLearned] = useState(0);
  const question = questions[index];
  useEffect(() => {
    setStudyContext(question ? { kind: "exercise", subjectId: question.subjectId, bookId: question.bookId, chapterId: question.chapterId } : null);
    return () => setStudyContext(null);
  }, [question]);
  const next = (known: boolean) => {
    void db.questions.update(question.id, known ? { learned: true, revise: false } : { learned: false, revise: true });
    if (known) setLearned(learned + 1);
    setIndex(index + 1);
  };
  return (
    <Dialog open wide onOpenChange={(open) => !open && onClose()} title={question ? tr("Question {0} of {1}", index + 1, questions.length) : tr("Practice finished")}>
      <ProgressBar label={tr("Practice progress")} value={(index / questions.length) * 100} className="mb-5" />
      {question ? <Step key={question.id} question={question} onNext={next} /> : (
        <div className="py-8 text-center">
          <p className="font-display text-4xl font-extrabold">{tr("{0} of {1}", learned, questions.length)}</p>
          <p className="mt-2 text-ink-soft">{tr("marked as learned. The rest are saved for revision.")}</p>
          <Button className="mt-6" onClick={onClose}>{tr("Done")}</Button>
        </div>
      )}
    </Dialog>
  );
}

function Step({ question, onNext }: { question: Question; onNext: (known: boolean) => void }) {
  const [choice, setChoice] = useState<number>();
  const [shown, setShown] = useState(false);
  const answer = answerOf(question);
  const choose = (index: number) => {
    if (shown) return;
    setChoice(index);
    setShown(true);
    if (question.correct !== undefined && index !== question.correct) void db.questions.update(question.id, { wrongCount: question.wrongCount + 1 });
  };
  return (
    <div className="space-y-4">
      <Text as="p" className="whitespace-pre-line text-lg font-semibold leading-relaxed [&.urdu]:font-normal">{question.text}</Text>
      {isChoice(question) ? <OptionList question={question} choice={choice} revealed={shown} onChoose={choose} /> : <Textarea aria-label={tr("Try it yourself")} placeholder={tr("Try the answer here first. This box is only for practice.")} />}
      {shown && !isChoice(question) && (answer ? <Text as="p" className="whitespace-pre-line rounded-2xl bg-muted/70 p-4 leading-relaxed">{answer}</Text> : <p className="rounded-2xl bg-muted/70 p-4 text-sm text-ink-soft">{tr("No answer is saved for this question yet. Check your textbook, then write it on the question card.")}</p>)}
      {shown && question.explanation && <Text as="p" className="text-ink-soft">{question.explanation}</Text>}
      <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
        {shown ? <><Button variant="soft" onClick={() => onNext(false)}><Brain /> {tr("Revise again")}</Button><Button onClick={() => onNext(true)}><CircleCheckBig /> {tr("I know it")}</Button></> : <Button onClick={() => setShown(true)}>{tr("Show answer")}</Button>}
      </div>
    </div>
  );
}
