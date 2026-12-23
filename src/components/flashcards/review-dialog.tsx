"use client";

import { motion } from "framer-motion";
import { useCallback, useEffect, useState } from "react";
import { tr } from "@/lib/i18n";
import { subjectStyle, Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ProgressBar } from "@/components/ui/progress";
import { useSubjectMap } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { reviewCard, type Grade } from "@/lib/srs";
import { setStudyContext } from "@/services/study-time";
import type { Flashcard } from "@/types";

const GRADES: { grade: Grade; label: string }[] = [{ grade: "again", label: "Again" }, { grade: "hard", label: "Hard" }, { grade: "good", label: "Good" }, { grade: "easy", label: "Easy" }];
const FACE = "absolute inset-0 grid place-items-center overflow-y-auto rounded-3xl p-6 text-center [backface-visibility:hidden]";

export function ReviewDialog({ cards, onClose }: { cards: Flashcard[]; onClose: () => void }) {
  const subjects = useSubjectMap();
  const [queue, setQueue] = useState(cards);
  const [done, setDone] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const card = queue[0];
  useEffect(() => {
    setStudyContext(card ? { kind: "flashcards", subjectId: card.subjectId, chapterId: card.chapterId } : null);
    return () => setStudyContext(null);
  }, [card]);

  const grade = useCallback((value: Grade) => {
    const next = { ...card, ...reviewCard(card, value), difficult: value === "again" ? true : value === "easy" ? false : card.difficult };
    void db.cards.put(next);
    setFlipped(false);
    setQueue(value === "again" ? [...queue.slice(1), next] : queue.slice(1));
    if (value !== "again") setDone(done + 1);
  }, [card, done, queue]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!card) return;
      if (event.key === " ") {
        event.preventDefault();
        setFlipped((f) => !f);
      }
      const choice = GRADES[Number(event.key) - 1];
      if (flipped && choice) grade(choice.grade);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card, flipped, grade]);

  return (
    <Dialog open wide onOpenChange={(open) => !open && onClose()} title={card ? tr("{0} left", queue.length) : tr("Deck finished")}>
      <ProgressBar label={tr("Cards reviewed")} value={(done / cards.length) * 100} className="mb-5" />
      {card ? (
        <div style={subjectStyle(subjects.get(card.subjectId)?.color)}>
          <button type="button" aria-label={flipped ? tr("Show front") : tr("Show back")} onClick={() => setFlipped(!flipped)} className="block h-72 w-full rounded-3xl [perspective:1400px]">
            <motion.span key={card.id + queue.length} className="relative block size-full [transform-style:preserve-3d]" initial={false} animate={{ rotateY: flipped ? 180 : 0 }} transition={{ duration: 0.45, ease: [0.3, 0.7, 0.2, 1] }}>
              <span aria-hidden={flipped} className={`${FACE} bg-sub text-white`}><Text className="whitespace-pre-line text-2xl font-bold">{card.front}</Text></span>
              <span aria-hidden={!flipped} className={`${FACE} border-2 border-sub bg-surface [transform:rotateY(180deg)]`}><Text className="whitespace-pre-line text-xl">{card.back || tr("No answer saved on this card.")}</Text></span>
            </motion.span>
          </button>
          <div className="mt-5 grid grid-cols-4 gap-2">
            {flipped ? GRADES.map(({ grade: value, label }, i) => {
              const days = reviewCard(card, value).interval;
              return <Button key={value} variant="soft" className="h-14 flex-col gap-0" title={tr("Press {0}", i + 1)} onClick={() => grade(value)}>{tr(label)}<span className="text-xs font-normal text-ink-soft">{days ? tr("{0} days", days) : tr("Now")}</span></Button>;
            }) : <Button className="col-span-4 h-14" onClick={() => setFlipped(true)}>{tr("Show answer")}</Button>}
          </div>
        </div>
      ) : <div className="py-10 text-center"><p className="font-display text-4xl font-extrabold">{done}</p><p className="mt-1 text-ink-soft">{tr("{0} reviewed", done === 1 ? tr("card") : tr("cards"))}</p><Button className="mt-6" onClick={onClose}>{tr("Done")}</Button></div>}
    </Dialog>
  );
}
