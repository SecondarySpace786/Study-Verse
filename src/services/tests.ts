import { db } from "@/lib/db";
import { buildQuestions, isAnswered, isChoice, isGradable, scoreOf } from "@/lib/tests";
import { uid } from "@/lib/utils";
import type { Question, TestConfig, TestResult } from "@/types";

export async function startTest(config: TestConfig): Promise<TestResult | null> {
  const questions = buildQuestions(await db.questions.toArray(), config);
  if (!questions.length) return null;
  const result: TestResult = { id: uid(), config: { ...config, count: questions.length }, questions, answers: questions.map((q) => ({ questionId: q.id, review: false })), startedAt: Date.now(), seconds: 0 };
  await db.tests.add(result);
  return result;
}

/** A test made of exactly the chosen questions, in order. Returns null if none can be graded. */
export async function startTestWith(chosen: Question[], title: string): Promise<TestResult | null> {
  const questions = chosen.filter(isGradable);
  if (!questions.length) return null;
  const config: TestConfig = {
    title, subjectIds: [...new Set(questions.map((q) => q.subjectId))], chapterIds: [], types: [...new Set(questions.map((q) => q.type))],
    difficulty: "any", count: questions.length, minutes: 0, totalMarks: questions.length, shuffle: false, mode: "exam", source: "all",
  };
  const result: TestResult = { id: uid(), config, questions, answers: questions.map((q) => ({ questionId: q.id, review: false })), startedAt: Date.now(), seconds: 0 };
  await db.tests.add(result);
  return result;
}

/** A missed question gains a strike. Answering it correctly later removes one. */
export async function finishTest(test: TestResult): Promise<void> {
  await db.transaction("rw", db.tests, db.questions, async () => {
    await db.tests.put({ ...test, finishedAt: Date.now() });
    for (const [index, question] of test.questions.entries()) {
      const answer = test.answers[index];
      if (!isAnswered(answer) || (!isChoice(question) && scoreOf(question, answer) === undefined)) continue;
      const correct = scoreOf(question, answer) === 1;
      await db.questions.where({ id: question.id }).modify((q) => { q.wrongCount = Math.max(0, q.wrongCount + (correct ? -1 : 1)); });
    }
  });
}

export async function markWritten(test: TestResult, index: number, score: number): Promise<void> {
  await db.transaction("rw", db.tests, db.questions, async () => {
    const before = test.answers[index].score;
    await db.tests.update(test.id, { answers: test.answers.map((a, i) => (i === index ? { ...a, score } : a)) });
    const strike = Number(score < 0.5) - Number(before !== undefined && before < 0.5);
    if (strike) await db.questions.where({ id: test.questions[index].id }).modify((q) => { q.wrongCount = Math.max(0, q.wrongCount + strike); });
  });
}
