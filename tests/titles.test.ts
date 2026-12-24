import { afterEach, describe, expect, it } from "vitest";
import { SUBJECTS } from "@/data/subjects";
import { TEXTBOOKS } from "@/data/textbooks";
import { displayLabel, nameOf } from "@/lib/i18n";
import { titleIn, titlesOf } from "@/lib/titles";
import { useSettings } from "@/stores/settings";

const TRANSLATIONS = {
  Civics: "شہریت",
  Education: "علم التعلیم",
  "Translation of Holy Quran": "ترجمۃ القرآن المجید",
  English: "انگریزی",
  "Islamic Education (Compulsory)": "اسلامیات لازمی",
  Urdu: "اردو",
  "Islamic Studies (Elective)": "اسلامیات اختیاری",
};

const custom = { title: "Physics Notes", titleUr: "طبیعیات", titleRoman: "Tabiyat" };
const civics = SUBJECTS[0];

afterEach(() => useSettings.getState().set({ language: "en" }));

describe("titleIn", () => {
  it("picks the title of the language", () => {
    expect([titleIn(custom, "en"), titleIn(custom, "ur"), titleIn(custom, "roman")]).toEqual(["Physics Notes", "طبیعیات", "Tabiyat"]);
  });

  it("falls back to the original title", () => {
    expect(titleIn({ title: "Physics", titleUr: "  " }, "ur")).toBe("Physics");
    expect(titleIn({ title: "Physics" }, "roman")).toBe("Physics");
  });

  it("lists every title once for searching", () => {
    expect(titlesOf(custom)).toEqual(["Physics Notes", "طبیعیات", "Tabiyat"]);
    expect(titlesOf({ name: "Physics", nameUr: "" })).toEqual(["Physics"]);
  });

  it("has the agreed names for the built-in books and subjects", () => {
    const expected = Object.entries(TRANSLATIONS);
    expect(SUBJECTS.map((s) => [s.name, s.nameUr])).toEqual(expected);
    expect(TEXTBOOKS.map((b) => [b.title, b.titleUr])).toEqual(expected);
  });
});

describe("displayLabel", () => {
  it("follows the language when a saved label is a title", () => {
    useSettings.getState().set({ language: "ur" });
    expect(nameOf(civics)).toBe("شہریت");
    expect(displayLabel("Civics", SUBJECTS)).toBe("شہریت");
    useSettings.getState().set({ language: "en" });
    expect(displayLabel("شہریت", SUBJECTS)).toBe("Civics");
  });

  it("follows the language for automatic test names", () => {
    useSettings.getState().set({ language: "ur" });
    const urdu = displayLabel("Civics test", SUBJECTS);
    expect(urdu).toContain("شہریت");
    useSettings.getState().set({ language: "en" });
    expect(displayLabel(urdu, SUBJECTS)).toBe("Civics test");
  });

  it("leaves a typed label alone", () => {
    useSettings.getState().set({ language: "ur" });
    expect(displayLabel("Reread Civics tonight", SUBJECTS)).toBe("Reread Civics tonight");
  });
});
