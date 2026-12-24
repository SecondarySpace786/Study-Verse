import { describe, expect, it } from "vitest";
import { buildSections, DEFAULT_PATTERN, problemsOf, replacementFor, totalMarks, versionOf } from "@/lib/paper";
import { toTextbookQuestions } from "@/services/textbook-questions";
import type { QuestionPaper } from "@/types";

const rows = [
  ...Array.from({ length: 12 }, (_, i) => ({ chapter: 1, type: "mcq" as const, text: `mcq ${i}`, options: ["a", "b", "c", "d"], correct: 2, page: 1 })),
  ...Array.from({ length: 6 }, (_, i) => ({ chapter: 1, type: "short" as const, text: `short ${i}`, page: 1 })),
];
const pool = toTextbookQuestions("civ", rows);
const paper = { sections: buildSections(pool, DEFAULT_PATTERN), createdAt: 1 } as QuestionPaper;

describe("question paper", () => {
  it("counts marks for attempted questions only and reports shortages", () => {
    // 10 objective, 5 of 6 short at 2 marks, and no long questions.
    expect(totalMarks(paper)).toBe(20);
    expect(problemsOf(paper)).toEqual([{ title: "Section C: Long Questions", missing: 2 }]);
  });

  it("never repeats a question, including replacements", () => {
    const ids = paper.sections.flatMap((s) => s.questions.map((q) => q.id));
    expect(new Set(ids).size).toBe(ids.length);
    const next = replacementFor(paper.sections[0].questions[0], paper, pool);
    expect(next && ids.includes(next.id)).toBe(false);
  });

  it("keeps the answer key correct when options are shuffled", () => {
    const version = versionOf(paper, 1);
    expect(versionOf(paper, 1)).toEqual(version);
    expect(version.sections[0].questions.every((q) => q.options[q.correct!] === "c")).toBe(true);
  });
});

describe("textbook questions", () => {
  it("drops invalid rows and duplicates and marks unverified keys", () => {
    const bad = { chapter: 0, type: "mcq" as const, text: "", page: 1 };
    const result = toTextbookQuestions("civ", [rows[0], rows[0], bad]);
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ origin: "textbook", chapterId: "civ-1", keyFrom: "ai" });
  });
});
