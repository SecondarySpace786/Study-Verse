import { z } from "zod";
import type { StudyDatabase } from "@/lib/db";
import { QUESTION_TYPES, type Question } from "@/types";

const RowSchema = z.object({
  chapter: z.number().int().positive(),
  section: z.string().default(""),
  number: z.coerce.string().default(""),
  type: z.enum(QUESTION_TYPES),
  text: z.string().min(1),
  options: z.array(z.coerce.string()).default([]),
  correct: z.number().int().nonnegative().optional(),
  answer: z.coerce.string().default(""),
  keyFrom: z.enum(["book", "ai"]).optional(),
  page: z.number().int().positive(),
});

export type ExerciseRow = z.input<typeof RowSchema>;

/** Bump when the files in src/data/exercises change, so existing libraries pick up new questions. */
const CONTENT_VERSION = 1;
const VERSION_KEY = "textbookQuestions";

function hash(text: string): string {
  let value = 5381;
  for (let i = 0; i < text.length; i++) value = ((value << 5) + value + text.charCodeAt(i)) >>> 0;
  return value.toString(36);
}

export function toTextbookQuestions(subjectId: string, rows: ExerciseRow[]): Question[] {
  const questions = new Map<string, Question>();
  rows.forEach((raw, order) => {
    const parsed = RowSchema.safeParse(raw);
    if (!parsed.success) return;
    const row = parsed.data;
    const correct = row.correct !== undefined && row.correct < row.options.length ? row.correct : undefined;
    const id = `tb-${subjectId}-${row.chapter}-${hash(`${row.section}|${row.number}|${row.text}|${row.options.join("|")}`)}`;
    questions.set(id, {
      id,
      subjectId,
      bookId: subjectId,
      chapterId: `${subjectId}-${row.chapter}`,
      type: row.type,
      origin: "textbook",
      text: row.text,
      options: row.options,
      correct,
      answer: row.answer,
      explanation: "",
      difficulty: "medium",
      topic: "",
      page: row.page,
      section: row.section,
      number: row.number,
      keyFrom: correct !== undefined || row.answer ? (row.keyFrom ?? "ai") : undefined,
      important: false,
      learned: false,
      revise: false,
      wrongCount: 0,
      // Keeps the printed order when lists sort by creation time.
      createdAt: order,
    });
  });
  return [...questions.values()];
}

async function loadExerciseFiles(): Promise<Question[]> {
  const files = await Promise.all([
    import("@/data/exercises/civ.json").then((m) => ["civ", m.default] as const),
    import("@/data/exercises/ilm.json").then((m) => ["ilm", m.default] as const),
    import("@/data/exercises/tar.json").then((m) => ["tar", m.default] as const),
    import("@/data/exercises/eng-1.json").then((m) => ["eng", m.default] as const),
    import("@/data/exercises/eng-2.json").then((m) => ["eng", m.default] as const),
    import("@/data/exercises/isl.json").then((m) => ["isl", m.default] as const),
    import("@/data/exercises/urd.json").then((m) => ["urd", m.default] as const),
  ]);
  return files.flatMap(([subjectId, rows]) => toTextbookQuestions(subjectId, rows as ExerciseRow[]));
}

/** Adds textbook questions the library does not have yet. Existing rows are never overwritten. */
export async function importTextbookQuestions(database: StudyDatabase, load: () => Promise<Question[]> = loadExerciseFiles): Promise<number> {
  if ((await database.meta.get(VERSION_KEY))?.value === CONTENT_VERSION) return 0;
  const questions = await load();
  return database.transaction("rw", database.questions, database.books, database.meta, async () => {
    const books = new Set(await database.books.toCollection().primaryKeys());
    const existing = new Set(await database.questions.toCollection().primaryKeys());
    const missing = questions.filter((q) => books.has(q.bookId!) && !existing.has(q.id));
    await database.questions.bulkAdd(missing);
    await database.meta.put({ id: VERSION_KEY, value: CONTENT_VERSION });
    return missing.length;
  });
}
