import { shuffle, uid } from "@/lib/utils";
import type { PaperSection, Question, QuestionPaper, QuestionType } from "@/types";

export interface SectionSpec {
  title: string;
  types: QuestionType[];
  count: number;
  attempt: number;
  marksEach: number;
  answerLines: number;
}

/** A starting pattern to edit. It is not an official board pattern. */
export const DEFAULT_PATTERN: SectionSpec[] = [
  { title: "Section A: Objective", types: ["mcq", "truefalse", "blank"], count: 10, attempt: 10, marksEach: 1, answerLines: 0 },
  { title: "Section B: Short Questions", types: ["short"], count: 8, attempt: 5, marksEach: 2, answerLines: 0 },
  { title: "Section C: Long Questions", types: ["long"], count: 3, attempt: 2, marksEach: 8, answerLines: 0 },
];

export const sectionMarks = (section: PaperSection) => Math.min(section.attempt, section.questions.length) * section.marksEach;
export const totalMarks = (paper: Pick<QuestionPaper, "sections">) => paper.sections.reduce((sum, s) => sum + sectionMarks(s), 0);

/** Fills each section from the pool without repeating a question. */
export function buildSections(pool: Question[], pattern: SectionSpec[], random: () => number = Math.random): PaperSection[] {
  const used = new Set<string>();
  return pattern.map(({ title, types, count, attempt, marksEach, answerLines }) => {
    const questions = shuffle(pool.filter((q) => types.includes(q.type) && !used.has(q.id)), random).slice(0, count);
    questions.forEach((q) => used.add(q.id));
    return { id: uid(), title, marksEach, attempt, answerLines, questions };
  });
}

export function problemsOf(paper: Pick<QuestionPaper, "sections">): { title: string; missing: number }[] {
  return paper.sections.filter((s) => s.attempt > s.questions.length).map((s) => ({ title: s.title, missing: s.attempt - s.questions.length }));
}

/** Another question of the same type that is not already on the paper. */
export function replacementFor(question: Question, paper: Pick<QuestionPaper, "sections">, pool: Question[], random: () => number = Math.random): Question | undefined {
  const used = new Set(paper.sections.flatMap((s) => s.questions.map((q) => q.id)));
  return shuffle(pool.filter((q) => q.type === question.type && q.subjectId === question.subjectId && !used.has(q.id)), random)[0];
}

function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

function shuffleOptions(question: Question, random: () => number): Question {
  if (question.type !== "mcq") return question;
  const order = shuffle(question.options.map((_, i) => i), random);
  return { ...question, options: order.map((i) => question.options[i]), correct: question.correct === undefined ? undefined : order.indexOf(question.correct) };
}

/** Version 0 is the paper as written. Later versions reorder questions and options the same way every time. */
export function versionOf(paper: QuestionPaper, version: number): QuestionPaper {
  if (!version) return paper;
  const random = seeded(version * 7919 + paper.createdAt);
  return { ...paper, sections: paper.sections.map((s) => ({ ...s, questions: shuffle(s.questions, random).map((q) => shuffleOptions(q, random)) })) };
}
