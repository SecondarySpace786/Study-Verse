export type TitleLanguage = "en" | "ur" | "roman";

/** A subject, or a book. */
export type Titled = { name: string; nameUr?: string } | { title: string; titleUr?: string; titleRoman?: string };

function variants(item: Titled): Record<TitleLanguage, string | undefined> {
  return "name" in item ? { en: item.name, ur: item.nameUr, roman: undefined } : { en: item.title, ur: item.titleUr, roman: item.titleRoman };
}

/** The title in one language, or the original title when there is no translation. */
export function titleIn(item: Titled, language: TitleLanguage): string {
  const titles = variants(item);
  return titles[language]?.trim() || titles.en || "";
}

/** Every title an item is known by, for searching and matching. */
export function titlesOf(item: Titled): string[] {
  return Object.values(variants(item)).filter((title): title is string => !!title?.trim());
}
