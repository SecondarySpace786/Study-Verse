"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Eye, EyeOff, Play, Plus, Search, SquarePen } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { nameOf, tr } from "@/lib/i18n";
import { PracticeDialog } from "@/components/exercises/practice-dialog";
import { BulkActions } from "@/components/exercises/bulk-actions";
import { answerOf, QuestionCard } from "@/components/exercises/question-card";
import { openQuestionEditor } from "@/components/exercises/question-editor";
import { EmptyState } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/fields";
import { useChapters, useSubjectMap } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { matches } from "@/lib/text";
import { shuffle } from "@/lib/utils";
import type { Question, QuestionOrigin, QuestionType } from "@/types";

type Status = "all" | "unanswered" | "unlearned" | "learned" | "revise" | "important" | "missed";
const STATUS: Record<Status, (q: Question) => boolean> = {
  all: () => true, unanswered: (q) => !answerOf(q), unlearned: (q) => !q.learned, learned: (q) => q.learned, revise: (q) => q.revise, important: (q) => q.important, missed: (q) => q.wrongCount > 0,
};
const PAGE = 25;

interface QuestionListProps {
  scope?: (question: Question) => boolean;
  /** Changes whenever `scope` picks a different set. */
  scopeKey: string;
  subjectId?: string;
  chapterId?: string;
  newType?: QuestionType;
  empty?: { title: string; body: string };
  extra?: ReactNode;
}

export function QuestionList({ scope = () => true, scopeKey, subjectId, chapterId, newType, empty, extra }: QuestionListProps) {
  const subjects = useSubjectMap();
  const chapters = useChapters();
  const all = useLiveQuery(() => (chapterId ? db.questions.where({ chapterId }).toArray() : subjectId ? db.questions.where({ subjectId }).toArray() : db.questions.toArray()), [subjectId, chapterId]);
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState("");
  const [chapter, setChapter] = useState("");
  const [origin, setOrigin] = useState<QuestionOrigin | "">("");
  const [status, setStatus] = useState<Status>("all");
  const [reveal, setReveal] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const [practice, setPractice] = useState<Question[]>();
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const toggle = (id: string) => setPicked((set) => { const next = new Set(set); if (!next.delete(id)) next.add(id); return next; });

  // eslint-disable-next-line react-hooks/exhaustive-deps -- scopeKey stands for the scope function
  const inScope = useMemo(() => (all ?? []).filter(scope).sort((a, b) => a.createdAt - b.createdAt), [all, scopeKey]);
  if (!all) return <div className="space-y-4"><div className="skeleton h-11" /><div className="skeleton h-44 rounded-3xl" /><div className="skeleton h-44 rounded-3xl" /></div>;
  const currentSubject = subjectId ?? subject;
  const visible = inScope.filter((q) => (!subject || q.subjectId === subject) && (!chapter || q.chapterId === chapter) && (!origin || q.origin === origin) && STATUS[status](q) && matches(query, q.text, q.answer, q.topic, ...q.options));
  const add = () => openQuestionEditor({ subjectId: currentSubject || undefined, chapterId: chapterId || chapter || undefined, type: newType });

  if (!inScope.length) {
    return <EmptyState icon={SquarePen} title={tr(empty?.title ?? "No questions yet")} body={tr(empty?.body ?? "Capture them from an exercise page in the reader, or add your own.")}><Button onClick={add}><Plus /> {tr("Add question")}</Button>{extra}</EmptyState>;
  }
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <label className="relative min-w-48 flex-1"><Search className="absolute start-3.5 top-3.5 size-4 text-ink-faint" /><Input type="search" dir="auto" className="ps-10" placeholder={tr("Search questions")} aria-label={tr("Search questions")} value={query} onChange={(e) => setQuery(e.target.value)} /></label>
        {!subjectId && !chapterId && <Select aria-label={tr("Subject")} className="w-auto max-w-48" value={subject} onChange={(e) => { setSubject(e.target.value); setChapter(""); }}><option value="">{tr("All subjects")}</option>{[...subjects.values()].map((s) => <option key={s.id} value={s.id}>{nameOf(s)}</option>)}</Select>}
        {currentSubject && !chapterId && <Select aria-label={tr("Chapter")} className="w-auto max-w-48" value={chapter} onChange={(e) => setChapter(e.target.value)}><option value="">{tr("All chapters")}</option>{chapters?.filter((c) => c.subjectId === currentSubject).map((c, i) => <option key={c.id} value={c.id}>{i + 1}. {c.title}</option>)}</Select>}
        <Select aria-label={tr("Source")} className="w-auto" value={origin} onChange={(e) => setOrigin(e.target.value as QuestionOrigin | "")}><option value="">{tr("Any source")}</option><option value="textbook">{tr("Textbook")}</option><option value="practice">{tr("Practice")}</option><option value="custom">{tr("Mine")}</option></Select>
        <Select aria-label={tr("Status")} className="w-auto" value={status} onChange={(e) => setStatus(e.target.value as Status)}><option value="all">{tr("Any status")}</option><option value="unanswered">{tr("No answer yet")}</option><option value="unlearned">{tr("Not learned")}</option><option value="learned">{tr("Learned")}</option><option value="revise">{tr("Revise later")}</option><option value="important">{tr("Important")}</option><option value="missed">{tr("Often missed")}</option></Select>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <p className="me-auto text-sm font-semibold text-ink-soft">{tr("{0} {1}, {2} learned", visible.length, visible.length === 1 ? tr("question") : tr("questions"), visible.filter((q) => q.learned).length)}</p>
        {extra}
        <Button variant="ghost" size="sm" onClick={() => setReveal(!reveal)}>{reveal ? <EyeOff /> : <Eye />} {reveal ? tr("Hide all answers") : tr("Show all answers")}</Button>
        <Button variant="outline" size="sm" onClick={add}><Plus /> {tr("Add question")}</Button>
        <Button size="sm" disabled={!visible.some((q) => !q.learned)} onClick={() => setPractice(shuffle(visible.filter((q) => !q.learned)))}><Play /> {tr("Practise")}</Button>
      </div>
      <BulkActions visible={visible} picked={picked} onPick={(ids) => setPicked(new Set(ids))} />
      {visible.length ? (
        <div className="space-y-4">
          {visible.slice(0, limit).map((q, i) => <QuestionCard key={`${q.id}-${reveal}`} question={q} number={i + 1} subject={subjects.get(q.subjectId)} reveal={reveal} showSubject={!subjectId && !chapterId} selected={picked.has(q.id)} onSelect={() => toggle(q.id)} />)}
          {visible.length > limit && <Button variant="soft" className="w-full" onClick={() => setLimit(limit + PAGE)}>{tr("Show {0} more", Math.min(PAGE, visible.length - limit))}</Button>}
        </div>
      ) : <EmptyState icon={Search} title={tr("No questions match")} body={tr("Change the filters to see more.")} />}
      {practice && <PracticeDialog questions={practice} onClose={() => setPractice(undefined)} />}
    </div>
  );
}
