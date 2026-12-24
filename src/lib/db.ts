import Dexie, { type EntityTable } from "dexie";
import type * as T from "@/types";

export class StudyDatabase extends Dexie {
  subjects!: EntityTable<T.Subject, "id">;
  books!: EntityTable<T.Book, "id">;
  files!: EntityTable<T.BookFile, "id">;
  chapters!: EntityTable<T.Chapter, "id">;
  questions!: EntityTable<T.Question, "id">;
  notes!: EntityTable<T.Note, "id">;
  attachments!: EntityTable<T.Attachment, "id">;
  annotations!: EntityTable<T.Annotation, "id">;
  bookmarks!: EntityTable<T.Bookmark, "id">;
  cards!: EntityTable<T.Flashcard, "id">;
  tests!: EntityTable<T.TestResult, "id">;
  sessions!: EntityTable<T.StudySession, "id">;
  tasks!: EntityTable<T.PlanTask, "id">;
  exams!: EntityTable<T.Exam, "id">;
  kit!: EntityTable<T.KitEntry, "id">;
  pageText!: EntityTable<T.PageText, "id">;
  verses!: EntityTable<T.QuranVerse, "id">;
  surahs!: EntityTable<T.SurahInfo, "id">;
  papers!: EntityTable<T.QuestionPaper, "id">;
  outbox!: EntityTable<T.OutboxEntry, "key">;
  meta!: EntityTable<T.MetaEntry, "id">;
  prefs!: EntityTable<T.PrefsRow, "id">;
  chats!: EntityTable<T.Chat, "id">;

  constructor(name = "studyverse") {
    super(name);
    this.version(1).stores({
      subjects: "id, order",
      books: "id, subjectId, kind, order",
      files: "id",
      chapters: "id, bookId, subjectId, status, nextRevision",
      questions: "id, subjectId, bookId, chapterId, type, origin",
      notes: "id, subjectId, chapterId, bookId, updatedAt",
      attachments: "id, noteId",
      annotations: "id, bookId, [bookId+page]",
      bookmarks: "id, bookId, subjectId, [bookId+page]",
      cards: "id, subjectId, chapterId, due",
      tests: "id, startedAt",
      sessions: "id, day, subjectId, bookId, chapterId, kind",
      tasks: "id, day, subjectId, chapterId",
      exams: "id, day, subjectId",
      kit: "id, subjectId, chapterId, kind",
      pageText: "id, bookId",
      verses: "id, surah",
      surahs: "id",
    });
    this.version(2).stores({ papers: "id, updatedAt", outbox: "key", meta: "id", prefs: "id", chats: "id, updatedAt" });
  }
}

/** The signed-in account's database. The sign-in gate chooses it before any page reads from it. */
export let db = new StudyDatabase();

export function selectDatabase(name: string): StudyDatabase {
  if (db.name !== name) {
    db.close();
    db = new StudyDatabase(name);
  }
  return db;
}
