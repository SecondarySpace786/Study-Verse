"use client";

import { closestCenter, DndContext, KeyboardSensor, PointerSensor, TouchSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { LayoutGrid, Library, List, Plus, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { nameOf, tr } from "@/lib/i18n";
import { BookCard } from "@/components/books/book-card";
import { BookEditor } from "@/components/books/book-editor";
import { openBookEditor } from "@/components/books/use-book-actions";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Chip, Input, Segmented, Select } from "@/components/ui/fields";
import { titlesOf } from "@/lib/titles";
import { useBooks, useChapters, useSubjectMap } from "@/hooks/use-data";
import { bookReading } from "@/lib/stats";
import { matches } from "@/lib/text";
import { cn, groupBy } from "@/lib/utils";
import { reorder } from "@/services/books";
import { useSettings } from "@/stores/settings";
import type { Book, Chapter, Subject } from "@/types";

type Sort = "custom" | "title" | "recent" | "progress";
type Filter = "all" | "favorite" | "bookmarked" | `subject:${string}` | `category:${string}`;

function SortableBook({ sortable, ...props }: { sortable: boolean; book: Book; subject: Subject | undefined; chapters: Chapter[]; view: "grid" | "list" }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: props.book.id, disabled: !sortable });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform), transition }} className={cn("min-w-0", isDragging && "relative z-10 opacity-90 shadow-lift")}>
      <BookCard {...props} dragHandle={sortable ? { ...attributes, ...listeners } : undefined} />
    </li>
  );
}

export function LibraryView() {
  const books = useBooks();
  const chapters = useChapters();
  const subjects = useSubjectMap();
  const { libraryView: view, set } = useSettings();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("custom");
  const [filter, setFilter] = useState<Filter>("all");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const byBook = useMemo(() => groupBy(chapters ?? [], (c) => c.bookId), [chapters]);

  if (!books || !chapters) return <PageSkeleton />;

  const visible = books.filter((book) => {
    const [kind, value] = filter.split(":");
    const allowed = kind === "all" || (kind === "favorite" && book.favorite) || (kind === "bookmarked" && book.bookmarked) || (kind === "subject" && book.subjectId === value) || (kind === "category" && book.category === value);
    const subject = subjects.get(book.subjectId);
    return allowed && matches(query, ...titlesOf(book), book.author, ...(subject ? titlesOf(subject) : []), ...(byBook[book.id] ?? []).map((c) => c.title));
  });
  const sorters: Record<Sort, (a: Book, b: Book) => number> = {
    custom: (a, b) => a.order - b.order,
    title: (a, b) => nameOf(a).localeCompare(nameOf(b)),
    recent: (a, b) => (b.lastOpenedAt ?? 0) - (a.lastOpenedAt ?? 0),
    progress: (a, b) => bookReading(b) - bookReading(a),
  };
  visible.sort(sorters[sort]);
  const sortable = sort === "custom" && filter === "all" && !query;
  const categories = [...new Set(books.map((b) => b.category).filter(Boolean))];
  const usedSubjects = [...subjects.values()].filter((s) => books.some((b) => b.subjectId === s.id));

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const ids = visible.map((b) => b.id);
    void reorder("books", arrayMove(ids, ids.indexOf(String(active.id)), ids.indexOf(String(over.id))));
  };

  return (
    <>
      <PageHeader title={tr("My Library")} subtitle={tr("Your textbooks, in the order you like. Drag the handle on a card to move it.")}>
        <Button onClick={() => openBookEditor({ type: "add", kind: "textbook" })}><Plus /> {tr("Add book")}</Button>
      </PageHeader>
      <div className="mb-6 space-y-3">
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-52 flex-1">
            <Search className="pointer-events-none absolute start-3.5 top-3.5 size-4 text-ink-faint" />
            <Input type="search" dir="auto" className="ps-10" placeholder={tr("Search books or chapters")} aria-label={tr("Search books or chapters")} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <Select aria-label={tr("Sort books")} className="w-auto" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
            <option value="custom">{tr("My order")}</option>
            <option value="title">{tr("A to Z")}</option>
            <option value="recent">{tr("Recently opened")}</option>
            <option value="progress">{tr("Most progress")}</option>
          </Select>
          <Segmented label={tr("Layout")} value={view} onChange={(libraryView) => set({ libraryView })} options={[{ value: "grid", label: <LayoutGrid />, title: tr("Grid view") }, { value: "list", label: <List />, title: tr("List view") }]} className="h-11 items-center" />
        </div>
        <div className="scroll-thin -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
          <Chip active={filter === "all"} onClick={() => setFilter("all")}>{tr("All")}</Chip>
          <Chip active={filter === "favorite"} onClick={() => setFilter("favorite")}>{tr("Favourites")}</Chip>
          <Chip active={filter === "bookmarked"} onClick={() => setFilter("bookmarked")}>{tr("Bookmarked")}</Chip>
          {usedSubjects.map((s) => <Chip key={s.id} active={filter === `subject:${s.id}`} onClick={() => setFilter(`subject:${s.id}`)}><span className="size-2 rounded-full" style={{ background: s.color }} />{nameOf(s)}</Chip>)}
          {categories.map((c) => <Chip key={c} active={filter === `category:${c}`} onClick={() => setFilter(`category:${c}`)}>{c}</Chip>)}
        </div>
      </div>
      {visible.length ? (
        <DndContext id="library" sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={visible.map((b) => b.id)} strategy={view === "grid" ? rectSortingStrategy : verticalListSortingStrategy}>
            <ul className={view === "grid" ? "grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-5" : "space-y-3"}>
              {visible.map((book) => <SortableBook key={book.id} sortable={sortable} book={book} subject={subjects.get(book.subjectId)} chapters={byBook[book.id] ?? []} view={view} />)}
            </ul>
          </SortableContext>
        </DndContext>
      ) : books.length ? (
        <EmptyState icon={Search} title={tr("No books match")} body={tr("Try a different word, in English or Urdu, or clear the filter.")}>
          <Button variant="soft" onClick={() => { setQuery(""); setFilter("all"); }}>{tr("Clear search")}</Button>
        </EmptyState>
      ) : (
        <EmptyState icon={Library} title={tr("Your shelf is empty")} body={tr("Add a PDF textbook to start reading.")}>
          <Button onClick={() => openBookEditor({ type: "add", kind: "textbook" })}><Plus /> {tr("Add book")}</Button>
        </EmptyState>
      )}
      <BookEditor />
    </>
  );
}
