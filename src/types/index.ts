export type ID = string;

export interface Subject {
  id: ID;
  name: string;
  nameUr: string;
  color: string;
  icon: string;
  order: number;
  custom?: boolean;
}

export type BookKind = "textbook" | "paper";

export interface Book {
  id: ID;
  subjectId: ID;
  kind: BookKind;
  title: string;
  titleUr: string;
  titleRoman?: string;
  klass: string;
  board: string;
  medium: string;
  session: string;
  edition: string;
  author: string;
  description: string;
  category: string;
  color?: string;
  totalPages: number;
  /** [pdfPage, printedPage] pairs. Numbering runs on from each pair until the next. */
  anchors: [number, number][];
  coverUrl?: string;
  cover?: Blob;
  /** Same-origin PDF that is copied into IndexedDB on first open. */
  bundledUrl?: string;
  sourceUrl?: string;
  sourceName?: string;
  sourceNote?: string;
  hasFile: boolean;
  fingerprint?: string;
  fileSize?: number;
  order: number;
  archived: boolean;
  favorite: boolean;
  bookmarked: boolean;
  lastPage: number;
  lastOpenedAt?: number;
  readPages: number[];
  createdAt: number;
}

export interface BookFile {
  id: ID;
  blob: Blob;
  name: string;
}

export const PREP_STATUSES = ["not-started", "in-progress", "completed", "needs-revision", "difficult", "fully-prepared"] as const;
export type PrepStatus = (typeof PREP_STATUSES)[number];

export interface Chapter {
  id: ID;
  bookId: ID;
  subjectId: ID;
  order: number;
  title: string;
  startPage: number;
  endPage: number;
  exerciseStart?: number;
  exerciseEnd?: number;
  status: PrepStatus;
  bookmarked: boolean;
  completedAt?: number;
  exerciseDone: boolean;
  revisionStep: number;
  nextRevision?: string;
  lastRevisedAt?: number;
  deadline?: string;
}

export const QUESTION_TYPES = ["mcq", "short", "long", "blank", "truefalse", "matching", "translation", "grammar", "additional"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export type QuestionOrigin = "textbook" | "practice" | "custom";
export type Difficulty = "easy" | "medium" | "hard";

export interface Question {
  id: ID;
  subjectId: ID;
  bookId?: ID;
  chapterId?: ID;
  type: QuestionType;
  origin: QuestionOrigin;
  text: string;
  options: string[];
  correct?: number;
  answer: string;
  explanation: string;
  difficulty: Difficulty;
  topic: string;
  page?: number;
  /** Printed exercise heading and question number, for textbook questions. */
  section?: string;
  number?: string;
  /** Who produced the answer key. "ai" keys are unverified. */
  keyFrom?: "book" | "ai";
  difficult?: boolean;
  note?: string;
  important: boolean;
  learned: boolean;
  revise: boolean;
  wrongCount: number;
  createdAt: number;
}

export interface Note {
  id: ID;
  title: string;
  html: string;
  text: string;
  color: string;
  dir: "auto" | "rtl" | "ltr";
  subjectId?: ID;
  chapterId?: ID;
  bookId?: ID;
  page?: number;
  tags: string[];
  pinned: boolean;
  favorite: boolean;
  deletedAt?: number;
  createdAt: number;
  updatedAt: number;
}

export interface Attachment {
  id: ID;
  noteId: ID;
  name: string;
  type: string;
  blob: Blob;
}

export type AnnotationKind = "highlight" | "underline" | "important" | "ink" | "sticky";
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Geometry is stored as fractions of the unrotated page, so it survives any zoom. */
export interface Annotation {
  id: ID;
  bookId: ID;
  page: number;
  kind: AnnotationKind;
  color: string;
  rects?: Rect[];
  points?: [number, number][];
  width?: number;
  at?: [number, number];
  text?: string;
  createdAt: number;
}

export interface Bookmark {
  id: ID;
  bookId: ID;
  subjectId: ID;
  page: number;
  label: string;
  createdAt: number;
}

export interface Flashcard {
  id: ID;
  subjectId: ID;
  chapterId?: ID;
  front: string;
  back: string;
  learned: boolean;
  difficult: boolean;
  ease: number;
  interval: number;
  reps: number;
  due: string;
  createdAt: number;
}

export interface TestConfig {
  title: string;
  subjectIds: ID[];
  chapterIds: ID[];
  types: QuestionType[];
  difficulty: Difficulty | "any";
  count: number;
  minutes: number;
  totalMarks: number;
  shuffle: boolean;
  mode: "practice" | "exam";
  source: "all" | "incorrect" | "important";
}

export interface TestAnswer {
  questionId: ID;
  choice?: number;
  text?: string;
  review: boolean;
  /** 0 to 1. Undefined until a written answer is self-marked. */
  score?: number;
}

export interface TestResult {
  id: ID;
  config: TestConfig;
  questions: Question[];
  answers: TestAnswer[];
  startedAt: number;
  finishedAt?: number;
  seconds: number;
}

export type StudyKind = "reading" | "exercise" | "test" | "flashcards" | "focus" | "revision";
export interface StudySession {
  id: ID;
  day: string;
  startedAt: number;
  seconds: number;
  kind: StudyKind;
  subjectId?: ID;
  bookId?: ID;
  chapterId?: ID;
  completed?: boolean;
}

export type TaskKind = "study" | "revision" | "exercise" | "test" | "custom";
export interface PlanTask {
  id: ID;
  day: string;
  start: string;
  minutes: number;
  title: string;
  kind: TaskKind;
  subjectId?: ID;
  chapterId?: ID;
  done: boolean;
  suggested: boolean;
  createdAt: number;
}

export interface Exam {
  id: ID;
  title: string;
  subjectId?: ID;
  day: string;
  time: string;
}

export interface KitEntry {
  id: ID;
  subjectId: ID;
  chapterId?: ID;
  kind: string;
  title: string;
  body: string;
  meaning: string;
  synonyms: string;
  antonyms: string;
  createdAt: number;
}

export interface PageText {
  id: ID;
  bookId: ID;
  page: number;
  text: string;
  source: "pdf" | "ocr";
}

export interface QuranWord {
  text: string;
  meaning: string;
}
export interface QuranVerse {
  id: ID;
  surah: number;
  ayah: number;
  arabic: string;
  translation: string;
  words: QuranWord[];
  memorized: boolean;
  revise: boolean;
}
export interface SurahInfo {
  id: number;
  intro: string;
  source: string;
}

export interface PaperSection {
  id: ID;
  title: string;
  marksEach: number;
  /** How many questions the student must attempt. */
  attempt: number;
  answerLines: number;
  questions: Question[];
}

export interface PaperHeader {
  institution: string;
  logo: string;
  title: string;
  klass: string;
  subject: string;
  date: string;
  minutes: number;
  passingMarks: number;
  code: string;
  instructions: string;
  footer: string;
}

export interface QuestionPaper {
  id: ID;
  name: string;
  header: PaperHeader;
  sections: PaperSection[];
  createdAt: number;
  updatedAt: number;
}

/** A local change waiting to be sent to the cloud. */
export interface OutboxEntry {
  key: string;
  table: string;
  id: string;
  updatedAt: number;
}

export interface MetaEntry {
  id: string;
  value: string | number;
}

/** Settings mirrored into the database so they synchronise with everything else. */
export interface PrefsRow {
  id: "settings";
  values: Record<string, unknown>;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface Chat {
  id: ID;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
}
