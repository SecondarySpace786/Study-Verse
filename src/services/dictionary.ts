interface DictionaryEntry {
  meanings: { partOfSpeech: string; synonyms: string[]; antonyms: string[]; definitions: { definition: string; example?: string }[] }[];
}

/** Free Dictionary API. Only the word itself is sent. */
export async function lookUpWord(word: string): Promise<{ meaning: string; synonyms: string; antonyms: string; body: string } | null> {
  try {
    const response = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.trim().toLowerCase())}`);
    if (!response.ok) return null;
    const [entry] = (await response.json()) as DictionaryEntry[];
    const main = entry.meanings[0];
    const all = (key: "synonyms" | "antonyms") => [...new Set(entry.meanings.flatMap((m) => m[key]))].slice(0, 5).join(", ");
    return { meaning: `(${main.partOfSpeech}) ${main.definitions[0].definition}`, synonyms: all("synonyms"), antonyms: all("antonyms"), body: main.definitions.find((d) => d.example)?.example ?? "" };
  } catch {
    return null;
  }
}
