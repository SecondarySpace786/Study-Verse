import { dayKey } from "@/lib/dates";
import { uid } from "@/lib/utils";
import type { Flashcard } from "@/types";

/** A card that has never been reviewed, so it is due today. */
export function newCard(fields: Partial<Flashcard> & Pick<Flashcard, "subjectId">): Flashcard {
  return { id: uid(), front: "", back: "", learned: false, difficult: false, ease: 2.5, interval: 0, reps: 0, due: dayKey(), createdAt: Date.now(), ...fields };
}
