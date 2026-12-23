"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { tr } from "@/lib/i18n";
import { QuestionEditor } from "@/components/exercises/question-editor";
import { QuestionList } from "@/components/exercises/question-list";
import { PageHeader } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import type { Question, QuestionType } from "@/types";

export type QuestionPage = "important" | "short" | "long" | "mcqs" | "all";

const PAGES: Record<QuestionPage, { title: string; subtitle: string; type?: QuestionType; scope: (q: Question) => boolean; empty: { title: string; body: string } }> = {
  important: { title: "Important Questions", subtitle: "Everything you starred, ready for exam week.", scope: (q) => q.important, empty: { title: "No starred questions", body: "Tap the star on any question and it appears here." } },
  short: { title: "Short Questions", subtitle: "Textbook and practice questions with brief answers.", type: "short", scope: (q) => q.type === "short", empty: { title: "No short questions yet", body: "Open a chapter’s exercise and capture its questions, or add your own." } },
  long: { title: "Long Questions", subtitle: "Detailed questions, with room to write a full answer.", type: "long", scope: (q) => q.type === "long", empty: { title: "No long questions yet", body: "Open a chapter’s exercise and capture its questions, or add your own." } },
  mcqs: { title: "MCQs", subtitle: "Pick an option to check it. Missed ones are remembered for revision.", type: "mcq", scope: (q) => q.type === "mcq", empty: { title: "No MCQs yet", body: "Capture them from an exercise page, or add your own." } },
  all: { title: "All questions", subtitle: "Every question in one list.", scope: () => true, empty: { title: "No questions yet", body: "Capture them from an exercise page, or add your own." } },
};

export function QuestionsView({ page }: { page: QuestionPage }) {
  const id = useSearchParams().get("id");
  const { title, subtitle, type, scope, empty } = PAGES[page];
  return (
    <>
      <PageHeader title={tr(title)} subtitle={tr(subtitle)}>{id && <Button variant="soft" asChild><Link href={`/questions/${page}`}>{tr("Show all questions")}</Link></Button>}</PageHeader>
      <QuestionList key={id ?? page} scopeKey={id ?? page} scope={id ? (q) => q.id === id : scope} newType={type} empty={empty} />
      <QuestionEditor />
    </>
  );
}
