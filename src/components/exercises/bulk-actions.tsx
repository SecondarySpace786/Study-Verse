"use client";

import { Brain, ClipboardCheck, Printer } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { startTestWith } from "@/services/tests";
import { useSelection } from "@/stores/selection";
import type { Question } from "@/types";

export function BulkActions({ visible, picked, onPick }: { visible: Question[]; picked: ReadonlySet<string>; onPick: (ids: string[]) => void }) {
  const router = useRouter();
  const chosen = visible.filter((q) => picked.has(q.id));
  const all = visible.length > 0 && chosen.length === visible.length;

  const test = async () => {
    const result = await startTestWith(chosen, tr("Selected Questions"));
    if (result) router.push(`/quizzes/take?id=${result.id}`);
    else toast.error(tr("These questions have no answer key yet"));
  };
  const revise = async () => {
    await db.questions.where("id").anyOf(chosen.map((q) => q.id)).modify({ revise: true });
    toast.success(tr("Added to revision"));
  };
  const paper = () => {
    useSelection.getState().send(chosen);
    router.push("/papers");
  };

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
      <label className="me-auto flex items-center gap-2 font-semibold">
        <input type="checkbox" className="size-4 accent-[var(--accent)]" checked={all} onChange={() => onPick(all ? [] : visible.map((q) => q.id))} />
        {tr("Select all")} {chosen.length > 0 && tr("({0} selected)", chosen.length)}
      </label>
      {chosen.length > 0 && (
        <>
          <Button size="sm" variant="tint" onClick={() => void test()}><ClipboardCheck /> {tr("Test these")}</Button>
          <Button size="sm" variant="tint" onClick={paper}><Printer /> {tr("Paper, print or PDF")}</Button>
          <Button size="sm" variant="outline" onClick={() => void revise()}><Brain /> {tr("Add to revision")}</Button>
        </>
      )}
    </div>
  );
}
