"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { useCallback, useState } from "react";
import { db } from "@/lib/db";
import { uid } from "@/lib/utils";
import type { Annotation } from "@/types";

type Step = { added: Annotation[]; removed: Annotation[] };
const HISTORY = 100;

async function apply({ added, removed }: Step): Promise<void> {
  await db.transaction("rw", db.annotations, async () => {
    await db.annotations.bulkDelete(removed.map((a) => a.id));
    await db.annotations.bulkPut(added);
  });
}

const reverse = ({ added, removed }: Step): Step => ({ added: removed, removed: added });

export function useAnnotations(bookId: string) {
  const annotations = useLiveQuery(() => db.annotations.where({ bookId }).toArray(), [bookId]) ?? [];
  const [past, setPast] = useState<Step[]>([]);
  const [future, setFuture] = useState<Step[]>([]);

  const commit = useCallback((step: Step) => {
    setPast((steps) => [...steps.slice(-HISTORY), step]);
    setFuture([]);
    void apply(step);
  }, []);
  const add = useCallback(
    (fields: Omit<Annotation, "id" | "bookId" | "createdAt">) => {
      const annotation: Annotation = { ...fields, id: uid(), bookId, createdAt: Date.now() };
      commit({ added: [annotation], removed: [] });
      return annotation;
    },
    [bookId, commit],
  );
  const remove = useCallback((items: Annotation[]) => items.length && commit({ added: [], removed: items }), [commit]);
  const update = useCallback((before: Annotation, changes: Partial<Annotation>) => commit({ added: [{ ...before, ...changes }], removed: [before] }), [commit]);

  const undo = () => {
    const step = past.at(-1);
    if (!step) return;
    setPast(past.slice(0, -1));
    setFuture([...future, step]);
    void apply(reverse(step));
  };
  const redo = () => {
    const step = future.at(-1);
    if (!step) return;
    setFuture(future.slice(0, -1));
    setPast([...past, step]);
    void apply(step);
  };
  return { annotations, add, remove, update, undo, redo, canUndo: past.length > 0, canRedo: future.length > 0 };
}
