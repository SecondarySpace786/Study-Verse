"use client";

import { LoaderCircle, ScanText, Trash2, WandSparkles } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { create } from "zustand";
import { tr } from "@/lib/i18n";
import { blankQuestion } from "@/components/exercises/question-editor";
import { PageImage } from "@/components/reader/page-image";
import { Text } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { useChapters } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { parseQuestions, type ParsedQuestion } from "@/lib/question-parser";
import { clamp } from "@/lib/utils";
import { recognize, type OcrLanguage } from "@/services/ocr";
import { renderToCanvas } from "@/services/pdf";
import { acquirePdf, getPageText, saveOcrText } from "@/services/pdf-cache";
import { QUESTION_TYPES, type Book, type QuestionType } from "@/types";

interface ImportTarget {
  book: Book;
  chapterId?: string;
  page: number;
}

const useImport = create<{ target: ImportTarget | null }>(() => ({ target: null }));
export const openQuestionImport = (target: ImportTarget) => useImport.setState({ target });

const NAMES: Record<QuestionType, string> = { mcq: "MCQ", short: "Short", long: "Long", blank: "Blank", truefalse: "True/false", matching: "Matching", translation: "Translation", grammar: "Grammar", additional: "Additional" };

export function QuestionImport() {
  const target = useImport((s) => s.target);
  return target ? <Form key={`${target.book.id}-${target.page}`} target={target} /> : null;
}

/** The student compares the text with the page and checks every question before it is saved. */
function Form({ target }: { target: ImportTarget }) {
  const { book } = target;
  const chapters = useChapters(book.id) ?? [];
  const [page, setPage] = useState(target.page);
  const [chapterId, setChapterId] = useState(target.chapterId ?? "");
  const [language, setLanguage] = useState<OcrLanguage>(book.medium === "English" ? "eng" : "urd");
  const [fallback, setFallback] = useState<QuestionType>("short");
  const [text, setText] = useState("");
  const [reading, setReading] = useState<number>();
  const [drafts, setDrafts] = useState<ParsedQuestion[]>();
  const close = () => useImport.setState({ target: null });

  const readPage = async () => {
    setReading(0);
    const { promise, release } = acquirePdf(book);
    try {
      const doc = await promise;
      let content = (await getPageText(book, doc, page)).text;
      if (!content) {
        content = await recognize(await renderToCanvas(await doc.getPage(page), 1800), language, setReading);
        await saveOcrText(book.id, page, content);
      }
      if (content) setText((t) => (t ? `${t}\n${content}` : content));
      else toast.error(tr("No text was found on this page."));
    } catch (error) {
      console.error(error);
      toast.error(tr("The page could not be read"), { description: tr("The first use of each language needs an internet connection. You can also type or paste the questions.") });
    } finally {
      release();
      setReading(undefined);
    }
  };
  const split = () => {
    const found = parseQuestions(text, fallback);
    if (!found.length) return void toast.error(tr("No questions found. Start each question on its own line."));
    setDrafts(found);
  };
  const edit = (index: number, changes: Partial<ParsedQuestion>) => setDrafts(drafts?.map((d, i) => (i === index ? { ...d, ...changes } : d)));
  const save = async () => {
    const ready = (drafts ?? []).filter((d) => d.text.trim());
    await db.questions.bulkAdd(ready.map((d, i) => blankQuestion({ ...d, options: d.type === "mcq" || d.type === "truefalse" ? d.options : [], origin: "textbook", subjectId: book.subjectId, bookId: book.id, chapterId: chapterId || undefined, page, createdAt: Date.now() + i })));
    toast.success(tr("{0} {1} added", ready.length, ready.length === 1 ? tr("question") : tr("questions")));
    close();
  };

  return (
    <Dialog
      open wide onOpenChange={(open) => !open && close()} title={drafts ? tr("Check the questions") : tr("Capture questions")}
      description={drafts ? tr("Correct any mistakes before saving.") : tr("Read them from the page, or type and paste them. Start each question on a new line.")}
      footer={drafts ? <><Button variant="soft" onClick={() => setDrafts(undefined)}>{tr("Back to text")}</Button><Button disabled={!drafts.length} onClick={() => void save()}>{tr("Add {0} questions", drafts.length)}</Button></> : <><Button variant="soft" onClick={close}>{tr("Cancel")}</Button><Button disabled={!text.trim()} onClick={split}><WandSparkles /> {tr("Find questions")}</Button></>}
    >
      {drafts ? (
        <ol className="space-y-4">
          {drafts.map((draft, index) => (
            <li key={index} className="space-y-2 rounded-2xl border p-3">
              <div className="flex gap-2">
                <Select aria-label={tr("Type")} className="h-9 w-auto text-sm" value={draft.type} onChange={(e) => edit(index, { type: e.target.value as QuestionType, options: e.target.value === "truefalse" ? ["True", "False"] : draft.options })}>{QUESTION_TYPES.map((t) => <option key={t} value={t}>{tr(NAMES[t])}</option>)}</Select>
                <Button variant="ghost" size="icon-sm" className="ms-auto text-bad" aria-label={tr("Remove question")} onClick={() => setDrafts(drafts.filter((_, i) => i !== index))}><Trash2 /></Button>
              </div>
              <Textarea aria-label={tr("Question {0}", index + 1)} className="min-h-16" value={draft.text} onChange={(e) => edit(index, { text: e.target.value })} />
              {(draft.type === "mcq" || draft.type === "truefalse") && draft.options.map((option, o) => (
                <label key={o} className="flex items-center gap-2"><input type="radio" name={`key-${index}`} aria-label={tr("Option {0} is correct", o + 1)} className="size-4.5 accent-(--good)" checked={draft.correct === o} onChange={() => edit(index, { correct: o })} /><Input dir="auto" className="h-9" value={option} onChange={(e) => edit(index, { options: draft.options.map((v, i) => (i === o ? e.target.value : v)) })} /></label>
              ))}
              {draft.answer && draft.type !== "mcq" && <Text as="p" className="text-sm text-ink-soft">{draft.answer}</Text>}
            </li>
          ))}
        </ol>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("PDF page")}><Input type="number" min={1} max={book.totalPages} value={page} onChange={(e) => setPage(clamp(Number(e.target.value) || 1, 1, book.totalPages))} /></Field>
              <Field label={tr("Page language")}><Select value={language} onChange={(e) => setLanguage(e.target.value as OcrLanguage)}><option value="urd">{tr("Urdu")}</option><option value="eng">{tr("English")}</option><option value="ara">{tr("Arabic")}</option><option value="urd+eng">{tr("Urdu and English")}</option></Select></Field>
            </div>
            <div className="scroll-thin max-h-[46dvh] overflow-y-auto rounded-xl"><PageImage book={book} page={page} /></div>
          </div>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label={tr("Chapter")}><Select value={chapterId} onChange={(e) => setChapterId(e.target.value)}><option value="">{tr("No chapter")}</option>{chapters.map((c, i) => <option key={c.id} value={c.id}>{i + 1}. {c.title}</option>)}</Select></Field>
              <Field label={tr("Treat plain ones as")}><Select value={fallback} onChange={(e) => setFallback(e.target.value as QuestionType)}><option value="short">{tr("Short questions")}</option><option value="long">{tr("Long questions")}</option><option value="additional">{tr("Additional")}</option></Select></Field>
            </div>
            <Button variant="outline" className="w-full" disabled={reading !== undefined} onClick={() => void readPage()}>{reading === undefined ? <ScanText /> : <LoaderCircle className="animate-spin" />} {reading === undefined ? tr("Read text from this page") : tr("Reading the page…")}</Button>
            {language !== "eng" && <p className="text-xs text-ink-soft">{tr("Automatic reading of printed Urdu makes many mistakes. Typing beside the page picture is often quicker.")}</p>}
            {reading !== undefined && <ProgressBar label={tr("Reading page")} value={Math.round(reading * 100)} />}
            <Textarea aria-label={tr("Question text")} className="min-h-[34dvh]" placeholder={tr("1. First question\n2. Second question\n(a) option (b) option")} value={text} onChange={(e) => setText(e.target.value)} />
          </div>
        </div>
      )}
    </Dialog>
  );
}
