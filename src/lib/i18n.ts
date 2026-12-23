import { UR } from "@/data/ur";
import { useSettings } from "@/stores/settings";

type Value = string | number | boolean | null | undefined;

const singular = (word: string) => (word.endsWith("ies") ? `${word.slice(0, -3)}y` : word.replace(/s$/, ""));

/** Fills `{0}`, `{1}` and so on. In English, "{0} chapters" becomes "1 chapter" when the number is one. */
export function fill(template: string, values: Value[], plurals: boolean): string {
  const show = (i: string) => {
    const value = values[Number(i)];
    return value === false || value === true || value == null ? "" : String(value);
  };
  return template.replace(/\{(\d)\}( [a-z]{3,}s\b)?/g, (_, i: string, noun = "") => show(i) + (plurals && show(i) === "1" ? singular(noun) : noun));
}

/**
 * Translates interface text. The English text is the key, so a missing entry still reads correctly.
 * The interface remounts when the language changes, so components can call this directly.
 */
export function tr(text: string, ...values: Value[]): string {
  const urdu = useSettings.getState().language === "ur";
  const template = (urdu && UR[text]) || text;
  return values.length ? fill(template, values, !urdu) : template;
}

type Named = { name: string; nameUr?: string } | { title: string; titleUr?: string };

const names = (item: Named) => ("name" in item ? [item.name, item.nameUr] : [item.title, item.titleUr]);

/** The name of a subject or book in the interface language. */
export function nameOf(item: Named): string {
  const [en, ur] = names(item);
  return (useSettings.getState().language === "ur" && ur) || en || "";
}

/** The name in the other language, for the second line under `nameOf`. */
export function otherNameOf(item: Named): string {
  const [en, ur] = names(item);
  return (useSettings.getState().language === "ur" ? ur && en : ur) || "";
}

/** Urdu dates keep Western digits so they match the page numbers printed in the books. */
export const dateLocale = () => (useSettings.getState().language === "ur" ? "ur-PK-u-nu-latn" : "en-GB");
