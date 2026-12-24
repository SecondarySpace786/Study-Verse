"use client";

import { motion } from "framer-motion";
import { CalendarClock, Settings2 } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useProfile } from "@/hooks/use-profile";
import { dateLocale, nameOf, tr } from "@/lib/i18n";
import { Ring } from "@/components/ui/progress";
import { QUOTES } from "@/data/quotes";
import { dayKey, daysBetween } from "@/lib/dates";
import { formatDuration } from "@/lib/format";
import { bookHref } from "@/lib/links";
import { bookReading } from "@/lib/stats";
import { hasUrdu } from "@/lib/text";
import { cn } from "@/lib/utils";
import { daysUntilExam, useSettings } from "@/stores/settings";
import type { Book, Subject } from "@/types";

function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

/** Reads from bottom to top. Longer titles get smaller type and wrap, so they stay inside the spine. */
function SpineTitle({ title }: { title: string }) {
  const urdu = hasUrdu(title);
  const long = title.length > (urdu ? 15 : 18);
  const type = urdu
    ? cn("font-urdu font-bold leading-[1.8]", long ? "text-base sm:text-lg" : "text-lg sm:text-xl", title.length <= 24 && "max-h-none whitespace-nowrap")
    : cn("font-extrabold leading-[1.15]", long ? "text-xs sm:text-sm" : "text-sm sm:text-lg");
  return (
    <span lang={urdu ? "ur" : "en"} dir={urdu ? "rtl" : "ltr"} className={cn("relative max-h-[calc(100%-1.75rem)] rotate-180 text-balance text-center text-white [writing-mode:vertical-rl]", type)}>
      {title}
    </span>
  );
}

/** Each spine is a real book: its height follows the page count and its fill follows the pages read. */
function Shelf({ books, subjects }: { books: Book[]; subjects: Map<string, Subject> }) {
  const most = Math.max(1, ...books.map((b) => b.totalPages));
  return (
    <div className="scroll-none overflow-x-auto overflow-y-hidden">
      <ul className="flex h-56 min-w-full items-end justify-center gap-1 px-1 sm:h-64 sm:w-max sm:gap-2 sm:px-2" aria-label={tr("Your bookshelf")}>
        {books.map((book, index) => {
          const progress = bookReading(book);
          const height = book.totalPages ? 66 + (book.totalPages / most) * 30 : 60;
          return (
            <motion.li key={book.id} className="flex h-full min-w-7 max-w-13 flex-1 items-end sm:flex-none" initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.05 * index, type: "spring", stiffness: 220, damping: 22 }}>
              <Link
                href={bookHref(book.id)}
                aria-label={tr("{0}, {1}% read", nameOf(book), progress)}
                title={tr("{0}: {1}% read", nameOf(book), progress)}
                style={{ height: `${height}%`, background: book.color ?? subjects.get(book.subjectId)?.color }}
                className={cn("relative flex w-full items-center justify-center overflow-hidden rounded-t-[5px] rounded-b-[2px] shadow-[inset_5px_0_6px_-4px_rgb(255_255_255/0.5),inset_-6px_0_8px_-5px_rgb(0_0_0/0.45)] outline-offset-4 transition-transform duration-300 ease-out hover:-translate-y-3 focus-visible:-translate-y-3 sm:w-12", !book.totalPages && "opacity-55")}
              >
                <span className="absolute inset-x-0 bottom-0 bg-black/22" style={{ height: `${100 - progress}%`, top: 0 }} aria-hidden />
                <span className="absolute inset-x-0 top-3 h-px bg-white/50" aria-hidden />
                <span className="absolute inset-x-0 bottom-3 h-px bg-white/50" aria-hidden />
                <SpineTitle title={nameOf(book)} />
              </Link>
            </motion.li>
          );
        })}
      </ul>
      <div className="h-2.5 min-w-full rounded-full bg-gold shadow-[0_8px_14px_-4px_rgb(0_0_0/0.5)]" aria-hidden />
    </div>
  );
}

export function Hero({ books, subjects, todaySeconds }: { books: Book[]; subjects: Map<string, Subject>; todaySeconds: number }) {
  const now = useNow();
  const { dailyGoalMinutes, examDate } = useSettings();
  const { name } = useProfile();
  const greeting = now.getHours() < 12 ? "Good morning" : now.getHours() < 17 ? "Good afternoon" : "Good evening";
  const quote = QUOTES[Math.abs(daysBetween("2026-01-01", dayKey(now))) % QUOTES.length];
  const examDays = daysUntilExam(examDate);
  const goal = Math.min(100, (todaySeconds / (dailyGoalMinutes * 60)) * 100);
  const quoteText = tr(quote.text);
  const locale = dateLocale();

  return (
    <section className="overflow-hidden rounded-[1.75rem] bg-rail text-white shadow-lift">
      <div className="grid grid-cols-1 items-end gap-8 p-5 sm:p-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)]">
        <div className="min-w-0">
          <p className="font-medium text-rail-ink">
            <time dateTime={now.toISOString()}>{now.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}, <span className="tabular-nums">{now.toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit", hour12: true })}</span></time>
          </p>
          <h1 className="mt-2 text-3xl font-extrabold leading-tight tracking-tight sm:text-[2.9rem]">{tr(greeting)}{name && `, ${name.split(" ")[0]}`}</h1>
          {!name && <Link href="/profile" className="mt-2 inline-flex items-center gap-2 text-sm font-medium text-rail-ink underline decoration-white/30 underline-offset-4 hover:text-white"><Settings2 className="size-4" /> {tr("Add your name and photo")}</Link>}
          <figure className="mt-5 max-w-xl border-s-2 border-gold ps-4" lang={hasUrdu(quoteText) ? "ur" : "en"} dir={hasUrdu(quoteText) ? "rtl" : "ltr"}>
            <blockquote className={cn("whitespace-pre-line text-white/92", quote.quran ? "quran text-2xl" : hasUrdu(quoteText) ? "urdu text-lg" : "text-lg leading-relaxed")}>{quoteText}</blockquote>
            {quote.by && <figcaption className="urdu text-sm text-rail-ink">{quote.by}</figcaption>}
          </figure>
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-4">
            <Link href="/focus" className="flex items-center gap-3.5 rounded-2xl">
              <Ring value={goal} size={60} stroke={6} label={tr("Today’s target")} className="text-gold"><span className="text-sm font-bold tabular-nums text-white">{Math.round(goal)}%</span></Ring>
              <span><span className="block text-sm text-rail-ink">{tr("Today’s target")}</span><span className="block text-lg font-bold tabular-nums">{formatDuration(todaySeconds)} / {formatDuration(dailyGoalMinutes * 60)}</span></span>
            </Link>
            <Link href={examDays === null ? "/settings" : "/planner"} className="flex items-center gap-3.5 rounded-2xl">
              <span className="grid size-15 place-items-center rounded-full bg-white/10 text-xl font-extrabold tabular-nums">{examDays ?? <CalendarClock className="size-6 text-gold" />}</span>
              <span><span className="block text-sm text-rail-ink">{tr("Days to exam")}</span><span className="block text-lg font-bold">{examDays === null ? tr("Set exam date") : new Date(`${examDate}T00:00`).toLocaleDateString(locale, { day: "numeric", month: "long" })}</span></span>
            </Link>
          </div>
        </div>
        <Shelf books={books} subjects={subjects} />
      </div>
    </section>
  );
}
