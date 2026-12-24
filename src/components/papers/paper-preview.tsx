import { tr } from "@/lib/i18n";
import { Text } from "@/components/shared/bits";
import { answerOf } from "@/components/exercises/question-card";
import { sectionMarks, totalMarks } from "@/lib/paper";
import { cn } from "@/lib/utils";
import type { Question, QuestionPaper } from "@/types";

export type PaperKind = "paper" | "key" | "solved";

/** The printable sheet. The browser shapes Urdu and Arabic, so print output matches the screen. */
export function PaperPreview({ paper, kind, color }: { paper: QuestionPaper; kind: PaperKind; color: boolean }) {
  const { header, sections } = paper;
  let number = 0;
  return (
    <article className={cn("paper-sheet mx-auto max-w-[210mm] bg-white p-8 text-[11pt] text-black print:p-0", !color && "grayscale")}>
      <header className="border-b-2 border-black pb-3 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- stored as a data URL */}
        {header.logo && <img src={header.logo} alt="" className="mx-auto mb-2 h-16 object-contain" />}
        <Text as="h2" className="text-xl font-bold">{header.institution}</Text>
        <Text as="p" className="font-semibold">{kind === "key" ? `${header.title} (${tr("Answer Key")})` : header.title}</Text>
        <dl className="mt-2 grid grid-cols-3 gap-x-4 text-start text-sm">
          {[["Class", header.klass], ["Subject", header.subject], ["Date", header.date], ["Time allowed", tr("{0} minutes", header.minutes)], ["Total marks", totalMarks(paper)], ["Passing marks", header.passingMarks || ""], ["Paper code", header.code]].map(([label, value]) => value ? <div key={String(label)} className="flex gap-1"><dt className="font-semibold">{tr(String(label))}:</dt><dd><bdi>{value}</bdi></dd></div> : null)}
        </dl>
        {kind === "paper" && <p className="mt-3 flex justify-between gap-6 text-sm"><span className="flex-1 border-b border-black text-start">{tr("Student name")}:</span><span className="w-48 border-b border-black text-start">{tr("Roll number")}:</span></p>}
      </header>
      {header.instructions && <Text as="p" className="mt-3 whitespace-pre-line text-sm italic">{header.instructions}</Text>}
      {sections.filter((s) => s.questions.length).map((section) => (
        <section key={section.id} className="mt-5">
          <div className="flex break-after-avoid items-baseline justify-between gap-4 border-b border-black pb-1">
            <Text as="h3" className="font-bold">{section.title}</Text>
            <span className="shrink-0 text-sm font-semibold">{sectionMarks(section)} {tr("marks")}</span>
          </div>
          {section.attempt < section.questions.length && <p className="text-sm font-semibold">{tr("Attempt any {0} out of {1}.", section.attempt, section.questions.length)}</p>}
          <ol>
            {section.questions.map((question) => <Item key={question.id} question={question} number={++number} marks={section.marksEach} lines={section.answerLines} kind={kind} />)}
          </ol>
        </section>
      ))}
      {header.footer && <Text as="p" className="mt-8 border-t border-black pt-2 text-center text-sm">{header.footer}</Text>}
    </article>
  );
}

function Item({ question, number, marks, lines, kind }: { question: Question; number: number; marks: number; lines: number; kind: PaperKind }) {
  const answer = answerOf(question);
  return (
    <li className="mt-3 break-inside-avoid">
      <div className="flex items-start gap-2">
        <span className="font-semibold">{number}.</span>
        <div className="min-w-0 flex-1">
          {kind !== "key" && <Text as="p" className="whitespace-pre-line">{question.text}</Text>}
          {kind !== "key" && question.options.length > 0 && <ul className="mt-1 grid grid-cols-2 gap-x-6">{question.options.map((option, i) => <li key={i} className="flex gap-2"><span>({String.fromCharCode(65 + i)})</span><Text>{option}</Text></li>)}</ul>}
          {kind !== "paper" && (
            <p className="mt-1">
              <span className="font-semibold">{tr("Answer")}: </span>
              {answer ? <Text>{question.correct === undefined ? answer : `(${String.fromCharCode(65 + question.correct)}) ${answer}`}</Text> : tr("No answer written yet.")}
              {answer && question.keyFrom === "ai" && <span className="text-xs"> [{tr("AI key, unverified")}]</span>}
            </p>
          )}
          {kind === "paper" && Array.from({ length: lines }, (_, i) => <div key={i} className="h-8 border-b border-gray-400" />)}
        </div>
        <span className="shrink-0 text-sm">({marks})</span>
      </div>
    </li>
  );
}
