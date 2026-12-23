import { normalize } from "@/lib/text";
import { percent, shuffle } from "@/lib/utils";
import type { Question, TestAnswer, TestConfig, TestResult } from "@/types";

export function isChoice(question: Question): boolean {
  return question.type === "mcq" || question.type === "truefalse";
}

/** Choice questions need an answer key before they can be graded. */
export function isGradable(question: Question): boolean {
  return !isChoice(question) || (question.correct !== undefined && question.correct < question.options.length);
}

export function matchingQuestions(all: Question[], config: Omit<TestConfig, "title" | "count" | "minutes" | "totalMarks">): Question[] {
  return all.filter(
    (q) =>
      isGradable(q) &&
      (!config.subjectIds.length || config.subjectIds.includes(q.subjectId)) &&
      (!config.chapterIds.length || (!!q.chapterId && config.chapterIds.includes(q.chapterId))) &&
      config.types.includes(q.type) &&
      (config.difficulty === "any" || q.difficulty === config.difficulty) &&
      (config.source === "all" || (config.source === "incorrect" ? q.wrongCount > 0 : q.important)),
  );
}

export function buildQuestions(all: Question[], config: TestConfig, random: () => number = Math.random): Question[] {
  const pool = matchingQuestions(all, config);
  return (config.shuffle ? shuffle(pool, random) : pool).slice(0, config.count);
}

export function isAnswered(answer: TestAnswer): boolean {
  return answer.choice !== undefined || !!answer.text?.trim();
}

/** Returns 0 to 1, or undefined when the student still has to mark a written answer. */
export function scoreOf(question: Question, answer: TestAnswer): number | undefined {
  if (isChoice(question)) return answer.choice === question.correct ? 1 : 0;
  if (!answer.text?.trim()) return 0;
  if (answer.score !== undefined) return answer.score;
  if (question.type === "blank" && question.answer) return normalize(answer.text) === normalize(question.answer) ? 1 : undefined;
  return undefined;
}

export interface TestSummary {
  obtained: number;
  total: number;
  percent: number;
  correct: number;
  partial: number;
  incorrect: number;
  unanswered: number;
  pending: number;
}

export function summarize(result: TestResult): TestSummary {
  const summary: TestSummary = { obtained: 0, total: result.config.totalMarks, percent: 0, correct: 0, partial: 0, incorrect: 0, unanswered: 0, pending: 0 };
  let points = 0;
  result.questions.forEach((question, index) => {
    const answer = result.answers[index];
    if (!isAnswered(answer)) {
      summary.unanswered++;
      return;
    }
    const score = scoreOf(question, answer);
    if (score === undefined) summary.pending++;
    else if (score >= 1) summary.correct++;
    else if (score > 0) summary.partial++;
    else summary.incorrect++;
    points += score ?? 0;
  });
  const share = result.questions.length ? points / result.questions.length : 0;
  summary.obtained = Math.round(share * summary.total * 10) / 10;
  summary.percent = percent(points, result.questions.length);
  return summary;
}
