import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { QUOTES } from "@/data/quotes";
import { TEXTBOOKS } from "@/data/textbooks";
import { UR } from "@/data/ur";
import { fill } from "@/lib/i18n";

/** Collects the first argument of every `tr("...")` call. */
function interfaceText(): Set<string> {
  const keys = new Set<string>();
  for (const name of readdirSync("src", { recursive: true, encoding: "utf8" })) {
    if (!/\.tsx?$/.test(name)) continue;
    const file = ts.createSourceFile(name, readFileSync(join("src", name), "utf8"), ts.ScriptTarget.Latest, false, name.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const visit = (node: ts.Node): void => {
      if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "tr") {
        const [text] = node.arguments;
        if (text && ts.isStringLiteralLike(text) && /[A-Za-z]{2,}/.test(text.text)) keys.add(text.text);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return keys;
}

const slots = (text: string) => [...new Set(text.match(/\{\d\}/g))].sort().join();

describe("Urdu interface", () => {
  it("translates every interface string", () => {
    expect([...interfaceText()].filter((key) => !(key in UR))).toEqual([]);
  });

  it("translates the text shown from data files", () => {
    const lines = [...QUOTES.map((q) => q.text), ...TEXTBOOKS.flatMap((b) => [b.description, b.sourceNote ?? ""])];
    expect(lines.filter((line) => /^[A-Z]/.test(line) && !(line in UR))).toEqual([]);
  });

  it("keeps the same placeholders in both languages", () => {
    expect(Object.entries(UR).filter(([en, ur]) => slots(en) !== slots(ur)).map(([en]) => en)).toEqual([]);
  });
});

describe("fill", () => {
  it("uses the singular for one", () => {
    expect(fill("{0} chapters", [1], true)).toBe("1 chapter");
    expect(fill("{0} entries", [1], true)).toBe("1 entry");
    expect(fill("{0} chapters", [12], true)).toBe("12 chapters");
    expect(fill("{0} of {1} pages", [1, 9], true)).toBe("1 of 9 pages");
  });

  it("drops empty values", () => {
    expect(fill("Score{0}", [false], true)).toBe("Score");
  });
});
