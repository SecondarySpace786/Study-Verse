"use client";

import { Archive, ArchiveRestore, BookOpen, FileUp, Heart, Info, Pencil, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { create } from "zustand";
import { nameOf, tr } from "@/lib/i18n";
import { confirm } from "@/components/ui/confirm";
import type { MenuAction } from "@/components/ui/menu";
import { db } from "@/lib/db";
import { bookHref, readerHref } from "@/lib/links";
import { deleteBook } from "@/services/books";
import type { Book, BookKind } from "@/types";

interface EditorStore {
  mode: { type: "add"; kind: BookKind; subjectId?: string } | { type: "edit"; book: Book } | { type: "replace"; book: Book } | null;
}

export const useBookEditor = create<EditorStore>(() => ({ mode: null }));
export const openBookEditor = (mode: EditorStore["mode"]) => useBookEditor.setState({ mode });

export async function toggleArchive(book: Book): Promise<void> {
  await db.books.update(book.id, { archived: !book.archived });
  toast.success(book.archived ? tr("{0} is back in your library", nameOf(book)) : tr("{0} archived", nameOf(book)), {
    action: { label: tr("Undo"), onClick: () => void db.books.update(book.id, { archived: book.archived }) },
  });
}

export async function removeBook(book: Book): Promise<boolean> {
  const ok = await confirm({
    title: tr("Delete {0}?", nameOf(book)),
    body: tr("This removes the PDF, chapters, questions, highlights and bookmarks of this book. Your notes and flashcards stay. This cannot be undone."),
    action: tr("Delete book"),
    danger: true,
  });
  if (!ok) return false;
  await deleteBook(book.id);
  toast.success(tr("{0} deleted", nameOf(book)));
  return true;
}

export function useBookActions() {
  const router = useRouter();
  return (book: Book): MenuAction[] => [
    { label: tr("Open book"), icon: BookOpen, onSelect: () => router.push(readerHref(book.id, book.lastPage)) },
    ...(book.kind === "textbook" ? [{ label: tr("Book page"), icon: Info, onSelect: () => router.push(bookHref(book.id)) }] : []),
    { label: tr("Edit details"), icon: Pencil, onSelect: () => openBookEditor({ type: "edit", book }), separated: true },
    { label: book.hasFile || book.bundledUrl ? tr("Replace PDF") : tr("Add PDF"), icon: FileUp, onSelect: () => openBookEditor({ type: "replace", book }) },
    { label: book.favorite ? tr("Remove favourite") : tr("Add to favourites"), icon: Heart, onSelect: () => void db.books.update(book.id, { favorite: !book.favorite }) },
    { label: book.archived ? tr("Restore") : tr("Archive"), icon: book.archived ? ArchiveRestore : Archive, onSelect: () => void toggleArchive(book) },
    { label: tr("Delete"), icon: Trash2, onSelect: () => void removeBook(book), danger: true, separated: true },
  ];
}
