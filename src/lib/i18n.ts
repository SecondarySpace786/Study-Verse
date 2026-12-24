import { UR } from "@/data/ur";
import { titleIn, titlesOf, type Titled } from "@/lib/titles";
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

/** The title of a subject or book in the interface language. */
export const nameOf = (item: Titled): string => titleIn(item, useSettings.getState().language);

const AUTO_TEST = "{0} test";

/** Saved labels, such as a session or test name, keep following the language when they are built from a title. */
export function displayLabel(label: string, items: Iterable<Titled>): string {
  for (const item of items) {
    for (const title of titlesOf(item)) {
      if (label === title) return nameOf(item);
      if (label === fill(AUTO_TEST, [title], false) || label === fill(UR[AUTO_TEST], [title], false)) return tr(AUTO_TEST, nameOf(item));
    }
  }
  return label;
}

/** Urdu dates keep Western digits so they match the page numbers printed in the books. */
export const dateLocale = () => (useSettings.getState().language === "ur" ? "ur-PK-u-nu-latn" : "en-GB");
