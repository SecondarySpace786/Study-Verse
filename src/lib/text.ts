const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200B-\u200F]/g;
const LETTER_FORMS: [RegExp, string][] = [
  [/[أإآٱ]/g, "ا"],
  [/[يىئ]/g, "ی"],
  [/ك/g, "ک"],
  [/[ہھةۃۂ]/g, "ه"],
  [/ؤ/g, "و"],
];

/** Folds Arabic and Urdu letter variants so either keyboard finds the same word. */
export function normalize(text: string): string {
  let result = text.normalize("NFKC").toLowerCase().replace(DIACRITICS, "");
  for (const [pattern, letter] of LETTER_FORMS) result = result.replace(pattern, letter);
  return result.replace(/\s+/g, " ").trim();
}

export function matches(query: string, ...fields: (string | undefined)[]): boolean {
  const needle = normalize(query);
  if (!needle) return true;
  const haystack = normalize(fields.filter(Boolean).join(" "));
  return needle.split(" ").every((word) => haystack.includes(word));
}

export function hasUrdu(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export function snippet(text: string, query: string, radius = 60): string {
  const first = query.trim().split(/\s+/)[0] ?? "";
  const at = Math.max(0, text.toLowerCase().indexOf(first.toLowerCase()));
  const start = Math.max(0, at - radius);
  return (start ? "… " : "") + text.slice(start, at + radius * 2).replace(/\s+/g, " ").trim();
}
