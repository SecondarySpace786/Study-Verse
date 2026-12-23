import { addDays, dayKey } from "@/lib/dates";
import { scoreOf, summarize } from "@/lib/tests";
import { percent } from "@/lib/utils";
import type { Book, Chapter, StudySession, Subject, TestResult } from "@/types";

export function totalSeconds(sessions: StudySession[]): number {
  return sessions.reduce((sum, s) => sum + s.seconds, 0);
}

const STREAK_MINIMUM = 60;

/** Consecutive days with at least a minute of study. Today only extends the streak, never breaks it. */
export function studyStreak(sessions: StudySession[], today = dayKey()): number {
  const perDay = new Map<string, number>();
  for (const s of sessions) perDay.set(s.day, (perDay.get(s.day) ?? 0) + s.seconds);
  const studied = (day: string) => (perDay.get(day) ?? 0) >= STREAK_MINIMUM;
  let day = studied(today) ? today : addDays(today, -1);
  let streak = 0;
  while (studied(day)) {
    streak++;
    day = addDays(day, -1);
  }
  return streak;
}

export function chapterReading(chapter: Chapter, book: Book | undefined): number {
  if (isChapterDone(chapter)) return 1;
  if (!book) return 0;
  const pages = chapter.endPage - chapter.startPage + 1;
  const read = book.readPages.filter((p) => p >= chapter.startPage && p <= chapter.endPage).length;
  return pages > 0 ? Math.min(1, read / pages) : 0;
}

export function isChapterDone(chapter: Chapter): boolean {
  return chapter.completedAt !== undefined;
}

export function bookReading(book: Book): number {
  return percent(book.readPages.length, book.totalPages);
}

/** Average score, 0 to 1, for each chapter that has been tested. */
export function chapterScores(tests: TestResult[]): Map<string, number> {
  const totals = new Map<string, { sum: number; count: number }>();
  for (const test of tests) {
    if (!test.finishedAt) continue;
    test.questions.forEach((question, index) => {
      if (!question.chapterId) return;
      const score = scoreOf(question, test.answers[index]);
      if (score === undefined) return;
      const entry = totals.get(question.chapterId) ?? { sum: 0, count: 0 };
      totals.set(question.chapterId, { sum: entry.sum + score, count: entry.count + 1 });
    });
  }
  return new Map([...totals].map(([id, { sum, count }]) => [id, sum / count]));
}

export const PREPARATION_WEIGHTS = { reading: 0.4, exercise: 0.2, tests: 0.25, revision: 0.15 };

/** Weighted from recorded activity: reading 40%, exercise 20%, test scores 25%, revision rounds 15%. */
export function chapterPreparation(chapter: Chapter, book: Book | undefined, score = 0): number {
  const w = PREPARATION_WEIGHTS;
  const revision = Math.min(1, chapter.revisionStep / 3);
  return chapterReading(chapter, book) * w.reading + (chapter.exerciseDone ? w.exercise : 0) + score * w.tests + revision * w.revision;
}

export interface SubjectStats {
  subject: Subject;
  chapters: number;
  completed: number;
  exercisesDone: number;
  exercises: number;
  completion: number;
  preparation: number;
  seconds: number;
  averageScore: number | null;
}

export interface StudyData {
  subjects: Subject[];
  books: Book[];
  chapters: Chapter[];
  sessions: StudySession[];
  tests: TestResult[];
}

export function activeChapters({ books, chapters }: Pick<StudyData, "books" | "chapters">): Chapter[] {
  const active = new Set(books.filter((b) => b.kind === "textbook" && !b.archived).map((b) => b.id));
  return chapters.filter((c) => active.has(c.bookId));
}

function mean(values: number[]): number {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : 0;
}

export function subjectStats(data: StudyData): SubjectStats[] {
  const scores = chapterScores(data.tests);
  const books = new Map(data.books.map((b) => [b.id, b]));
  const chapters = activeChapters(data);
  return data.subjects.map((subject) => {
    const own = chapters.filter((c) => c.subjectId === subject.id);
    const completed = own.filter(isChapterDone).length;
    const withExercise = own.filter((c) => c.exerciseStart);
    const results = data.tests.flatMap((test) =>
      test.finishedAt ? test.questions.flatMap((q, i) => (q.subjectId === subject.id ? [scoreOf(q, test.answers[i])] : [])) : [],
    );
    const marked = results.filter((s): s is number => s !== undefined);
    return {
      subject,
      chapters: own.length,
      completed,
      exercises: withExercise.length,
      exercisesDone: withExercise.filter((c) => c.exerciseDone).length,
      completion: percent(completed, own.length),
      preparation: Math.round(mean(own.map((c) => chapterPreparation(c, books.get(c.bookId), scores.get(c.id)))) * 100),
      seconds: totalSeconds(data.sessions.filter((s) => s.subjectId === subject.id)),
      averageScore: marked.length ? Math.round(mean(marked) * 100) : null,
    };
  });
}

export function overallPreparation(data: StudyData): number {
  const scores = chapterScores(data.tests);
  const books = new Map(data.books.map((b) => [b.id, b]));
  return Math.round(mean(activeChapters(data).map((c) => chapterPreparation(c, books.get(c.bookId), scores.get(c.id)))) * 100);
}

export function averageTestScore(tests: TestResult[]): number | null {
  const finished = tests.filter((t) => t.finishedAt);
  return finished.length ? Math.round(mean(finished.map((t) => summarize(t).percent))) : null;
}

export interface WeakChapter {
  chapter: Chapter;
  reasons: ("low-score" | "difficult" | "overdue" | "needs-revision")[];
  weight: number;
}

export function weakChapters(data: StudyData, today = dayKey()): WeakChapter[] {
  const scores = chapterScores(data.tests);
  return activeChapters(data)
    .map((chapter) => {
      const reasons: WeakChapter["reasons"] = [];
      const score = scores.get(chapter.id);
      if (score !== undefined && score < 0.6) reasons.push("low-score");
      if (chapter.status === "difficult") reasons.push("difficult");
      if (chapter.status === "needs-revision") reasons.push("needs-revision");
      if (chapter.nextRevision && chapter.nextRevision < today) reasons.push("overdue");
      return { chapter, reasons, weight: reasons.length + (score !== undefined ? 1 - score : 0) };
    })
    .filter((item) => item.reasons.length)
    .sort((a, b) => b.weight - a.weight);
}
