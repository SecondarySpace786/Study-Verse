import type { QuestionType } from "@/types";

export interface ParsedQuestion {
  type: QuestionType;
  text: string;
  options: string[];
  correct?: number;
  answer: string;
}

const NUMBERED = /^\s*(?:(?:Q|سوال)\s*[.:]?\s*)?(?:\(?(?:\d{1,3}|[۰-۹]{1,3}|[٠-٩]{1,3}|[ivx]{1,5})\s*[).:\-–۔]|[-–](?:\d{1,3}|[۰-۹]{1,3}|[ivx]{1,5})\b)\s*/i;
const OPTION = /(?:^|\s)\(?(الف|ا|ب|ج|د|[a-dA-D])\s*[).]\s*/g;
const ANSWER = /^\s*(?:answer|ans|جواب|درست جواب)\s*[.:۔\-]\s*/i;
const BLANK = /_{3,}|\.{4,}|…{2,}|۔{3,}/;
const TRUE_FALSE = /(?:\(?\s*(?:true\s*\/\s*false|t\s*\/\s*f)\s*\)?|(?:ص|درست)\s*[/\\]\s*(?:غ|غلط))\s*$/i;

function optionIndex(label: string): number {
  const found = ["الف", "ب", "ج", "د"].indexOf(label === "ا" ? "الف" : label);
  return found >= 0 ? found : "abcd".indexOf(label.toLowerCase());
}

function splitOptions(text: string): { stem: string; options: string[] } {
  const marks = [...text.matchAll(OPTION)];
  const start = marks.findIndex((m) => optionIndex(m[1]) === 0);
  const run = start < 0 ? [] : marks.slice(start).filter((m, i) => optionIndex(m[1]) === i);
  if (run.length < 2) return { stem: text, options: [] };
  const options = run.map((mark, i) => text.slice(mark.index + mark[0].length, run[i + 1]?.index ?? text.length).trim());
  return { stem: text.slice(0, run[0].index).trim(), options };
}

function parseBlock(block: string, fallback: QuestionType): ParsedQuestion | null {
  const lines = block.split("\n");
  const answerAt = lines.findIndex((line) => ANSWER.test(line));
  const answer = answerAt < 0 ? "" : lines.slice(answerAt).join("\n").replace(ANSWER, "").trim();
  const body = (answerAt < 0 ? lines : lines.slice(0, answerAt)).join(" ").replace(/\s+/g, " ").trim();
  if (body.length < 3) return null;

  const { stem, options } = splitOptions(body);
  if (options.length) {
    const label = answer.match(/^\(?\s*(الف|ب|ج|د|[a-dA-D])\s*\)?\s*$/)?.[1];
    const index = label ? optionIndex(label) : options.findIndex((o) => o === answer);
    const correct = index >= 0 && index < options.length ? index : undefined;
    return { type: "mcq", text: stem, options, correct, answer: correct === undefined ? "" : options[correct] };
  }
  if (TRUE_FALSE.test(body)) {
    const correct = /^(true|t|درست|ص)$/i.test(answer) ? 0 : /^(false|f|غلط|غ)$/i.test(answer) ? 1 : undefined;
    return { type: "truefalse", text: body.replace(TRUE_FALSE, "").trim(), options: ["True", "False"], correct, answer: "" };
  }
  return { type: BLANK.test(body) ? "blank" : fallback, text: body, options: [], answer };
}

/** Turns numbered English or Urdu text into draft questions for the student to check. */
export function parseQuestions(text: string, fallback: QuestionType = "short"): ParsedQuestion[] {
  const blocks: string[] = [];
  for (const line of text.replace(/\r/g, "").split("\n")) {
    if (!line.trim()) {
      if (blocks.length && blocks.at(-1)) blocks.push("");
      continue;
    }
    const startsNew = NUMBERED.test(line);
    const cleaned = startsNew ? line.replace(NUMBERED, "") : line;
    const continues = /^\s*\(?(الف|ب|ج|د|[a-dA-D])\s*[).]/.test(line) || ANSWER.test(line);
    if (blocks.at(-1) === "" && continues) blocks.pop();
    if (startsNew || !blocks.length) blocks.push(cleaned);
    else blocks[blocks.length - 1] += (blocks.at(-1) ? "\n" : "") + cleaned;
  }
  return blocks.map((block) => parseBlock(block, fallback)).filter((q): q is ParsedQuestion => q !== null);
}
