export interface KitSection {
  kind: string;
  label: string;
  /** Vocabulary cards have meaning, synonyms and antonyms. The others have a title and body. */
  words?: boolean;
  hint: string;
}

const NOTES: KitSection[] = [
  { kind: "definition", label: "Definitions", hint: "A term and its exact definition" },
  { kind: "concept", label: "Key concepts", hint: "A main idea in your own words" },
];

export const KITS: Record<string, KitSection[]> = {
  eng: [
    { kind: "vocabulary", label: "Vocabulary", words: true, hint: "A new word from the lesson" },
    { kind: "grammar", label: "Grammar rules", hint: "Rule, then an example" },
    { kind: "idiom", label: "Idioms and phrasal verbs", hint: "Phrase, meaning and a sentence" },
    { kind: "essay", label: "Essays", hint: "Outline or full essay" },
    { kind: "letter", label: "Letters and applications", hint: "Format and body" },
    { kind: "translation", label: "Translation practice", hint: "Urdu passage, then your English" },
    { kind: "summary", label: "Summaries and paraphrases", hint: "Lesson or stanza" },
  ],
  urd: [
    { kind: "vocabulary", label: "الفاظ معانی", words: true, hint: "لفظ اور اس کا معنی" },
    { kind: "nazm", label: "تشریح نظم و غزل", hint: "شعر، پھر اس کی تشریح" },
    { kind: "author", label: "مصنفین اور شعرا", hint: "تعارف اور ادبی خدمات" },
    { kind: "summary", label: "خلاصے", hint: "سبق کا خلاصہ" },
    { kind: "grammar", label: "قواعد", hint: "اصول اور مثال" },
    { kind: "essay", label: "مضامین", hint: "خاکہ یا مکمل مضمون" },
    { kind: "letter", label: "خطوط اور درخواستیں", hint: "خط یا درخواست" },
  ],
  tar: [
    { kind: "theme", label: "Themes and lessons", hint: "The main teaching of a passage" },
    { kind: "vocabulary", label: "Quranic words", words: true, hint: "A word and its meaning" },
  ],
  civ: [...NOTES, { kind: "thinker", label: "Thinkers and theories", hint: "Name, theory and criticism" }, { kind: "difference", label: "Differences", hint: "Compare two terms point by point" }, { kind: "constitution", label: "Constitution facts", hint: "Article, date or institution" }],
  ilm: [...NOTES, { kind: "thinker", label: "Educationists and theories", hint: "Name, theory and use in class" }, { kind: "difference", label: "Differences", hint: "Compare two terms point by point" }],
  isl: [...NOTES, { kind: "verse", label: "Verses with translation", hint: "Copy these from your textbook" }, { kind: "hadith", label: "Hadith with translation", hint: "Copy these from your textbook" }, { kind: "personality", label: "Personalities", hint: "Life and services" }],
  ele: [...NOTES, { kind: "verse", label: "Verses with translation", hint: "Copy these from your textbook" }, { kind: "hadith", label: "Hadith with translation", hint: "Copy these from your textbook" }, { kind: "history", label: "Events and dates", hint: "What happened, when and why" }],
};

export const DEFAULT_KIT = NOTES;

export const TENSES: { name: string; form: string; example: string }[] = [
  { name: "Present simple", form: "Subject + base verb (s/es)", example: "She studies civics." },
  { name: "Present continuous", form: "am/is/are + verb-ing", example: "She is studying civics." },
  { name: "Present perfect", form: "has/have + third form", example: "She has studied civics." },
  { name: "Present perfect continuous", form: "has/have been + verb-ing", example: "She has been studying since noon." },
  { name: "Past simple", form: "Subject + second form", example: "She studied civics." },
  { name: "Past continuous", form: "was/were + verb-ing", example: "She was studying when I called." },
  { name: "Past perfect", form: "had + third form", example: "She had studied before the test." },
  { name: "Past perfect continuous", form: "had been + verb-ing", example: "She had been studying for two hours." },
  { name: "Future simple", form: "will + base verb", example: "She will study tomorrow." },
  { name: "Future continuous", form: "will be + verb-ing", example: "She will be studying at six." },
  { name: "Future perfect", form: "will have + third form", example: "She will have studied by six." },
  { name: "Future perfect continuous", form: "will have been + verb-ing", example: "She will have been studying for an hour." },
];

const EBOOKS = "https://ebooks.pk/book";

/** Other places to find a book, kept from the first version of StudyVerse. */
export const MORE_SOURCES: Record<string, { label: string; url: string }[]> = {
  civ: [{ label: "ebooks.pk", url: `${EBOOKS}/civics-11-urdu-medium-2023-24/read` }],
  ilm: [{ label: "ebooks.pk", url: `${EBOOKS}/ilm-ul-taleem-11-urdu-medium-2026-27/read` }],
  tar: [{ label: "ebooks.pk", url: `${EBOOKS}/tarjuma-tul-quran-ul-majeed-11-2023-24/read` }],
  eng: [{ label: "ebooks.pk", url: `${EBOOKS}/english-11-2025-26/read` }],
  isl: [{ label: "ebooks.pk", url: `${EBOOKS}/islamiat-compulsory-11-2025-26/read` }],
  urd: [{ label: "ebooks.pk", url: `${EBOOKS}/urdu-11-2026-27/read` }],
  ele: [{ label: "Elective notes on Zahid Notes", url: "https://www.zahidenotes.com/2024/05/1st-year-islamiat-elective-notes-pdf-download.html" }],
};
