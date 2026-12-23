import { fromKey } from "@/lib/dates";
import { dateLocale, tr } from "@/lib/i18n";

export function formatDay(key: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }, locale = dateLocale()): string {
  return fromKey(key).toLocaleDateString(locale, options);
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return tr(seconds > 0 ? "<1m" : "0m");
  const hours = Math.floor(minutes / 60);
  return hours ? tr("{0}h {1}m", hours, minutes % 60) : tr("{0}m", minutes);
}
