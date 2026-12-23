import { describe, expect, it } from "vitest";
import { TEXTBOOKS } from "@/data/textbooks";
import { PRACTICE } from "@/data/practice";
import { addDays } from "@/lib/dates";
import { toPdf, toPrinted } from "@/lib/pages";
import { suggestPlan } from "@/lib/planner";
import { parseQuestions } from "@/lib/question-parser";
import { reviewCard, scheduleRevision } from "@/lib/srs";
import { studyStreak } from "@/lib/stats";
import { buildQuestions, summarize } from "@/lib/tests";
import { matches } from "@/lib/text";
import { newChapter } from "@/services/seed";
import type { Question, StudySession, TestConfig, TestResult } from "@/types";

const question = (changes: Partial<Question>): Question => ({
  id: "q", subjectId: "civ", type: "mcq", origin: "custom", text: "?", options: ["a", "b"], correct: 0, answer: "", explanation: "",
  difficulty: "medium", topic: "", important: false, learned: false, revise: false, wrongCount: 0, createdAt: 0, ...changes,
});
const config: TestConfig = { title: "", subjectIds: [], chapterIds: [], types: ["mcq", "blank", "short"], difficulty: "any", count: 10, minutes: 0, totalMarks: 20, shuffle: false, mode: "exam", source: "all" };

describe("textbook catalog", () => {
  it("keeps every chapter and exercise inside its book, in order", () => {
    for (const book of TEXTBOOKS) {
      book.chapters.forEach(([, start, exercise], i) => {
        const end = book.chapters[i + 1]?.[1] ?? book.lastChapterEnd + 1;
        expect(start).toBeLessThan(exercise);
        expect(exercise).toBeLessThan(end);
      });
      expect(book.lastChapterEnd).toBeLessThanOrEqual(book.totalPages);
    }
  });
  it("links each practice question to a real chapter", () => {
    for (const item of PRACTICE) {
      const book = TEXTBOOKS.find((b) => b.subjectId === item.subjectId)!;
      expect(book.chapters[item.chapter]).toBeDefined();
      expect(new Set(item.options).size).toBe(4);
    }
  });
});

describe("page numbers", () => {
  const civics = { anchors: [[4, 1], [26, 24], [46, 45]] as [number, number][], totalPages: 137 };
  it("converts both ways around missing pages", () => {
    expect(toPrinted(civics, 2)).toBeNull();
    expect(toPrinted(civics, 25)).toBe(22);
    expect(toPrinted(civics, 26)).toBe(24);
    expect(toPdf(civics, 24)).toBe(26);
    expect(toPdf(civics, 23)).toBeNull();
    expect(toPdf(civics, 999)).toBeNull();
  });
});

describe("search", () => {
  it("matches Urdu written with Arabic letters and without marks", () => {
    expect(matches("علم شهريت", "عِلمِ شہریت کا تعارف")).toBe(true);
    expect(matches("civ شہریت", "Civics", "شہریت")).toBe(true);
    expect(matches("قانون", "ریاست")).toBe(false);
  });
});

describe("spaced repetition", () => {
  const card = { ease: 2.5, interval: 0, reps: 0, due: "2027-01-01", learned: false };
  it("lengthens intervals and resets on a miss", () => {
    const first = reviewCard(card, "good", "2027-01-01");
    const second = reviewCard(first, "good", "2027-01-02");
    const third = reviewCard(second, "good", "2027-01-05");
    expect([first.interval, second.interval, third.interval]).toEqual([1, 3, 8]);
    expect(reviewCard(third, "again", "2027-01-13")).toMatchObject({ interval: 0, due: "2027-01-13" });
  });
  it("marks a chapter fully prepared after five confident rounds", () => {
    let chapter = { revisionStep: 0, status: "completed" };
    for (let i = 0; i < 5; i++) chapter = scheduleRevision(chapter, true, "2027-01-01");
    expect(chapter.status).toBe("fully-prepared");
  });
});

describe("streak", () => {
  const session = (day: string, seconds = 300): StudySession => ({ id: day, day, startedAt: 0, seconds, kind: "reading" });
  it("counts back from yesterday when today is empty and ignores tiny sessions", () => {
    expect(studyStreak([session("2027-01-02"), session("2027-01-03")], "2027-01-04")).toBe(2);
    expect(studyStreak([session("2027-01-03", 20)], "2027-01-04")).toBe(0);
  });
});

describe("tests", () => {
  it("leaves out choice questions without an answer key", () => {
    expect(buildQuestions([question({ id: "1" }), question({ id: "2", correct: undefined })], config).map((q) => q.id)).toEqual(["1"]);
  });
  it("grades choices and waits for written answers to be marked", () => {
    const result: TestResult = {
      id: "t", config, startedAt: 0, seconds: 0,
      questions: [question({}), question({}), question({ type: "short", options: [], correct: undefined }), question({ type: "blank", options: [], correct: undefined, answer: "Lahore" })],
      answers: [
        { questionId: "q", choice: 0, review: false },
        { questionId: "q", review: false },
        { questionId: "q", text: "essay", review: false },
        { questionId: "q", text: " lahore ", review: false },
      ],
    };
    expect(summarize(result)).toMatchObject({ correct: 2, unanswered: 1, pending: 1, obtained: 10, percent: 50 });
    result.answers[2].score = 0.5;
    expect(summarize(result)).toMatchObject({ partial: 1, pending: 0, obtained: 12.5 });
  });
});

describe("planner", () => {
  const chapter = (subjectId: string, order: number) => newChapter({ id: `${subjectId}-${order}`, bookId: subjectId, subjectId, order, title: `${order}`, startPage: 1, endPage: 2 });
  const request = {
    chapters: [...Array.from({ length: 8 }, (_, i) => chapter("civ", i)), ...Array.from({ length: 8 }, (_, i) => chapter("eng", i))],
    exams: [], from: "2027-01-01", days: 4, minutesPerDay: 90, sessionMinutes: 45, startTime: "16:00", existing: [],
  };
  it("balances equal subjects and never repeats a chapter", () => {
    const plan = suggestPlan(request);
    expect(plan).toHaveLength(8);
    expect(plan.filter((t) => t.subjectId === "civ")).toHaveLength(4);
    expect(new Set(plan.map((t) => t.chapterId)).size).toBe(8);
  });
  it("favours the subject with the nearer exam", () => {
    const plan = suggestPlan({ ...request, examDate: "2027-04-01", exams: [{ id: "e", title: "", subjectId: "eng", day: addDays("2027-01-01", 10), time: "" }] });
    expect(plan.filter((t) => t.subjectId === "eng").length).toBeGreaterThan(plan.filter((t) => t.subjectId === "civ").length);
  });
});

describe("question parser", () => {
  it("reads English and Urdu multiple choice questions", () => {
    const [english, urdu] = parseQuestions("1. Capital of Pakistan?\na) Lahore b) Islamabad c) Karachi d) Quetta\nAnswer: b\n2- ریاست کے عناصر کتنے ہیں؟\n(الف) دو (ب) تین (ج) چار (د) پانچ\nجواب: ج");
    expect(english).toMatchObject({ type: "mcq", text: "Capital of Pakistan?", correct: 1, options: ["Lahore", "Islamabad", "Karachi", "Quetta"] });
    expect(urdu).toMatchObject({ type: "mcq", correct: 2, options: ["دو", "تین", "چار", "پانچ"] });
  });
  it("tells blanks, true or false and written questions apart", () => {
    const types = parseQuestions("1. The sun rises in the ______.\n2. Water is wet. (True/False)\nAnswer: True\n3. Define state.\nAnswer: A people with territory.").map((q) => q.type);
    expect(types).toEqual(["blank", "truefalse", "short"]);
  });
});
