import { PRACTICE } from "@/data/practice";
import { SUBJECTS } from "@/data/subjects";
import { TEXTBOOKS, type TextbookSeed } from "@/data/textbooks";
import type { StudyDatabase } from "@/lib/db";
import type { Book, Chapter, Question } from "@/types";

function toBook(seed: TextbookSeed, order: number, now: number): Book {
  return {
    id: seed.subjectId,
    subjectId: seed.subjectId,
    kind: "textbook",
    title: seed.title,
    titleUr: seed.titleUr,
    klass: "11th Class (FA Part 1)",
    board: "Punjab Board",
    medium: seed.medium,
    session: seed.session,
    edition: seed.edition,
    author: seed.author,
    description: seed.description,
    category: "",
    totalPages: seed.totalPages,
    anchors: seed.anchors,
    coverUrl: seed.file && `/covers/${seed.file}.webp`,
    bundledUrl: seed.file && `/textbooks/${seed.file}.pdf`,
    sourceUrl: seed.sourceUrl,
    sourceName: seed.sourceName,
    sourceNote: seed.sourceNote,
    hasFile: false,
    order,
    archived: false,
    favorite: false,
    bookmarked: false,
    lastPage: 1,
    readPages: [],
    createdAt: now,
  };
}

export function newChapter(fields: Pick<Chapter, "id" | "bookId" | "subjectId" | "order" | "title" | "startPage" | "endPage"> & Partial<Chapter>): Chapter {
  return { status: "not-started", bookmarked: false, exerciseDone: false, revisionStep: 0, ...fields };
}

function toChapters(seed: TextbookSeed): Chapter[] {
  return seed.chapters.map(([title, startPage, exerciseStart], index) => {
    const endPage = seed.chapters[index + 1] ? seed.chapters[index + 1][1] - 1 : seed.lastChapterEnd;
    return newChapter({
      id: `${seed.subjectId}-${index + 1}`,
      bookId: seed.subjectId,
      subjectId: seed.subjectId,
      order: index,
      title,
      startPage,
      endPage,
      exerciseStart,
      exerciseEnd: endPage,
    });
  });
}

function toQuestions(now: number): Question[] {
  return PRACTICE.map((item, index) => ({
    id: `practice-${item.subjectId}-${index}`,
    subjectId: item.subjectId,
    bookId: item.subjectId,
    chapterId: `${item.subjectId}-${item.chapter + 1}`,
    type: "mcq",
    origin: "practice",
    text: item.text,
    options: item.options,
    correct: item.correct,
    answer: item.options[item.correct],
    explanation: item.explanation,
    difficulty: item.difficulty ?? "medium",
    topic: "",
    important: false,
    learned: false,
    revise: false,
    wrongCount: 0,
    createdAt: now,
  }));
}

/** Fills an empty database once. Later runs never touch the student's data. */
export async function seedDatabase(database: StudyDatabase): Promise<void> {
  await database.transaction("rw", database.subjects, database.books, database.chapters, database.questions, async () => {
    if (await database.subjects.count()) return;
    const now = Date.now();
    await database.subjects.bulkAdd(SUBJECTS);
    await database.books.bulkAdd(TEXTBOOKS.map((seed, order) => toBook(seed, order, now)));
    await database.chapters.bulkAdd(TEXTBOOKS.flatMap(toChapters));
    await database.questions.bulkAdd(toQuestions(now));
  });
}
