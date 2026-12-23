"use client";

import { ArrowDown, ArrowUp, BookOpen, Bookmark, Brain, CheckCircle2, Circle, Flame, MoreHorizontal, NotebookPen, Pencil, SquarePen, Target, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { openChapterEditor } from "@/components/books/chapter-editor";
import { StatusDot, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm";
import { Menu } from "@/components/ui/menu";
import { ProgressBar } from "@/components/ui/progress";
import { formatDay } from "@/lib/format";
import { db } from "@/lib/db";
import { bookHref, chapterHref, readerHref, testHref } from "@/lib/links";
import { chapterReading } from "@/lib/stats";
import { cn } from "@/lib/utils";
import { reorder } from "@/services/books";
import { setCompleted, setStatus } from "@/services/chapters";
import { useUi } from "@/stores/ui";
import type { Book, Chapter } from "@/types";

interface ChapterRowProps {
  chapter: Chapter;
  book: Book;
  siblings: Chapter[];
  notes?: number;
  important?: number;
}

export function ChapterRow({ chapter, book, siblings, notes = 0, important = 0 }: ChapterRowProps) {
  const router = useRouter();
  const setQuickNote = useUi((s) => s.setQuickNote);
  const index = siblings.findIndex((c) => c.id === chapter.id);
  const done = !!chapter.completedAt;
  const reading = Math.round(chapterReading(chapter, book) * 100);

  const move = (step: number) => {
    const ids = siblings.map((c) => c.id);
    [ids[index], ids[index + step]] = [ids[index + step], ids[index]];
    void reorder("chapters", ids);
  };
  const remove = async () => {
    if (!(await confirm({ title: tr("Delete this chapter?"), body: tr("“{0}” leaves the chapter list. The PDF, notes and questions stay.", chapter.title), action: tr("Delete chapter"), danger: true }))) return;
    await db.transaction("rw", db.chapters, db.questions, db.notes, async () => {
      await db.chapters.delete(chapter.id);
      await db.questions.where({ chapterId: chapter.id }).modify({ chapterId: undefined });
      await db.notes.where({ chapterId: chapter.id }).modify({ chapterId: undefined });
    });
    toast.success(tr("Chapter deleted"), { action: { label: tr("Undo"), onClick: () => void db.chapters.put(chapter) } });
  };

  return (
    <article className="group grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-3 px-3 py-3.5 transition-colors hover:bg-muted/45 sm:px-5 lg:grid-cols-[auto_minmax(0,1fr)_10rem_auto_auto] lg:gap-x-5">
      <button
        type="button"
        aria-label={done ? tr("Mark {0} as not completed", chapter.title) : tr("Mark {0} as completed", chapter.title)}
        aria-pressed={done}
        onClick={() => void setCompleted(chapter, !done)}
        className={cn("grid size-9 place-items-center rounded-full transition hover:scale-110", done ? "text-good" : "text-ink-faint hover:text-good")}
      >
        {done ? <CheckCircle2 className="size-6" /> : <Circle className="size-6" />}
      </button>
      <Link href={chapterHref(chapter)} className="min-w-0 rounded-lg">
        <span className="flex items-baseline gap-2.5">
          <span className="shrink-0 text-sm font-bold tabular-nums text-sub-text">{index + 1}</span>
          <Text className="min-w-0 text-[1.02rem] font-semibold">{chapter.title}</Text>
          {chapter.bookmarked && <Bookmark className="size-3.5 shrink-0 self-center fill-current text-sub-text" aria-label={tr("Bookmarked")} />}
        </span>
        <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
          <span>{tr("PDF pages {0} to {1} ({2})", chapter.startPage, chapter.endPage, chapter.endPage - chapter.startPage + 1)}</span>
          {notes > 0 && <span>{notes} {notes === 1 ? tr("note") : tr("notes")}</span>}
          {important > 0 && <span>{tr("{0} important", important)}</span>}
          {chapter.deadline && !done && <span className="font-semibold text-warn">{tr("Finish by {0}", formatDay(chapter.deadline))}</span>}
        </span>
      </Link>
      <div className="space-y-1.5 max-lg:order-4 max-lg:col-span-2 max-lg:col-start-2">
        <div className="flex justify-between gap-2"><StatusDot status={chapter.status} /><span className="text-xs font-semibold tabular-nums">{reading}%</span></div>
        <ProgressBar value={reading} label={tr("{0} reading progress", chapter.title)} className="h-1.5" />
      </div>
      <div className="flex flex-wrap gap-2 max-lg:order-5 max-lg:col-span-2 max-lg:col-start-2">
        <Button variant="tint" size="sm" asChild><Link href={chapterHref(chapter)}><BookOpen /> {tr("Read chapter")}</Link></Button>
        {chapter.exerciseStart && <Button variant="outline" size="sm" asChild><Link href={readerHref(book.id, chapter.exerciseStart)}><SquarePen /> {tr("Open exercise")}</Link></Button>}
      </div>
      <Menu
        trigger={<Button variant="ghost" size="icon-sm" className="max-lg:order-3" aria-label={tr("More actions for {0}", chapter.title)}><MoreHorizontal /></Button>}
        actions={[
          { label: tr("View solutions"), icon: CheckCircle2, onSelect: () => router.push(`${bookHref(book.id, "solved")}&chapter=${chapter.id}`) },
          { label: tr("Start test"), icon: Target, onSelect: () => router.push(testHref({ subject: book.subjectId, chapter: chapter.id })) },
          { label: tr("Add note"), icon: NotebookPen, onSelect: () => setQuickNote({ subjectId: book.subjectId, bookId: book.id, chapterId: chapter.id }) },
          { label: chapter.bookmarked ? tr("Remove bookmark") : tr("Bookmark chapter"), icon: Bookmark, onSelect: () => void db.chapters.update(chapter.id, { bookmarked: !chapter.bookmarked }), separated: true },
          { label: tr("Mark as difficult"), icon: Flame, onSelect: () => void setStatus(chapter, "difficult") },
          { label: tr("Mark for revision"), icon: Brain, onSelect: () => void setStatus(chapter, "needs-revision") },
          { label: tr("Edit chapter"), icon: Pencil, onSelect: () => openChapterEditor(book, chapter.order, chapter), separated: true },
          ...(index > 0 ? [{ label: tr("Move up"), icon: ArrowUp, onSelect: () => move(-1) }] : []),
          ...(index < siblings.length - 1 ? [{ label: tr("Move down"), icon: ArrowDown, onSelect: () => move(1) }] : []),
          { label: tr("Delete chapter"), icon: Trash2, onSelect: () => void remove(), danger: true, separated: true },
        ]}
      />
    </article>
  );
}
