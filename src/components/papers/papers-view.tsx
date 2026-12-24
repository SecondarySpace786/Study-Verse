"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Copy, Plus, Printer, Save, Shuffle, Trash2, Wand2 } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { nameOf, tr } from "@/lib/i18n";
import { PaperPreview, type PaperKind } from "@/components/papers/paper-preview";
import { SectionEditor } from "@/components/papers/section-editor";
import { PageHeader } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm";
import { Chip, Field, Input, Segmented, Select, Switch, Textarea } from "@/components/ui/fields";
import { useChapters, useDisplayLabel, useSubjects } from "@/hooks/use-data";
import { db } from "@/lib/db";
import { buildSections, DEFAULT_PATTERN, problemsOf, replacementFor, totalMarks, versionOf } from "@/lib/paper";
import { uid } from "@/lib/utils";
import { imageToDataUrl } from "@/services/notes";
import { useSelection } from "@/stores/selection";
import type { PaperHeader, PaperSection, Question, QuestionPaper } from "@/types";

function blankPaper(): QuestionPaper {
  const now = Date.now();
  return {
    id: uid(),
    name: "",
    header: { institution: "", logo: "", title: "Term Examination", klass: "11th Class (FA Part 1)", subject: "", date: "", minutes: 120, passingMarks: 0, code: "", instructions: "", footer: "" },
    sections: [],
    createdAt: now,
    updatedAt: now,
  };
}

/** Questions ticked in the Question Bank arrive as their own section. */
function withSelection(paper: QuestionPaper, questions: Question[]): QuestionPaper {
  if (!questions.length) return paper;
  return { ...paper, sections: [{ id: uid(), title: "Selected Questions", marksEach: 2, attempt: questions.length, answerLines: 0, questions }] };
}

export function PapersView() {
  const subjects = useSubjects() ?? [];
  const label = useDisplayLabel();
  const paperName = ({ name, header }: QuestionPaper) => (name === `${header.subject} ${header.title}`.trim() ? `${label(header.subject)} ${header.title}`.trim() : name);
  const chapters = useChapters() ?? [];
  const questions = useLiveQuery(() => db.questions.toArray(), []);
  const saved = useLiveQuery(() => db.papers.orderBy("updatedAt").reverse().toArray(), []) ?? [];
  const [paper, setPaper] = useState(() => withSelection(blankPaper(), useSelection.getState().questions));
  const [subjectId, setSubjectId] = useState("");
  const [chapterIds, setChapterIds] = useState<string[]>([]);
  const [kind, setKind] = useState<PaperKind>("paper");
  const [version, setVersion] = useState("0");
  const [color, setColor] = useState(false);
  const [printing, setPrinting] = useState(false);

  useEffect(() => useSelection.getState().clear(), []);

  useEffect(() => {
    if (!printing) return;
    document.body.classList.add("printing");
    const done = () => setPrinting(false);
    window.addEventListener("afterprint", done);
    void document.fonts.ready.then(() => window.print());
    return () => {
      window.removeEventListener("afterprint", done);
      document.body.classList.remove("printing");
    };
  }, [printing]);

  const pool = (questions ?? []).filter((q) => (!subjectId || q.subjectId === subjectId) && (!chapterIds.length || chapterIds.includes(q.chapterId ?? "")));
  const header = (changes: Partial<PaperHeader>) => setPaper((p) => ({ ...p, header: { ...p.header, ...changes } }));
  const sections = (change: (list: PaperSection[]) => PaperSection[]) => setPaper((p) => ({ ...p, sections: change(p.sections) }));
  const shown = versionOf(paper, Number(version));
  const problems = problemsOf(paper);

  const generate = () => {
    if (!subjectId) return void toast.error(tr("Choose a subject first"));
    sections(() => buildSections(pool, DEFAULT_PATTERN));
  };
  const save = async () => {
    await db.papers.put({ ...paper, name: paper.name || `${paper.header.subject} ${paper.header.title}`.trim(), updatedAt: Date.now() });
    toast.success(tr("Paper saved"));
  };
  const replace = (sectionId: string, question: Question) => {
    const next = replacementFor(question, paper, pool.length ? pool : (questions ?? []));
    if (!next) return void toast.error(tr("No other question of this type is available"));
    sections((list) => list.map((s) => (s.id === sectionId ? { ...s, questions: s.questions.map((q) => (q.id === question.id ? next : q)) } : s)));
  };
  const chooseSubject = (id: string) => {
    setSubjectId(id);
    setChapterIds([]);
    const subject = subjects.find((s) => s.id === id);
    header({ subject: subject ? nameOf(subject) : "" });
  };
  const text = (label: string, key: keyof PaperHeader, type = "text") => (
    <Field label={label}><Input type={type} dir="auto" value={paper.header[key]} onChange={(e) => header({ [key]: type === "number" ? Number(e.target.value) : e.target.value })} /></Field>
  );

  return (
    <>
      <PageHeader title={tr("Paper Generator")} subtitle={tr("Build an examination paper from your question bank, then print it or save it as a PDF.")}>
        <Button variant="outline" onClick={() => setPaper(blankPaper())}><Plus /> {tr("New paper")}</Button>
        <Button variant="outline" disabled={!paper.sections.length} onClick={() => { setPaper({ ...paper, id: uid(), createdAt: Date.now(), name: `${paper.name} (2)` }); toast.success(tr("Copy created. Save it to keep it.")); }}><Copy /> {tr("Duplicate")}</Button>
        <Button disabled={!paper.sections.length} onClick={() => void save()}><Save /> {tr("Save paper")}</Button>
      </PageHeader>

      {saved.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <Select aria-label={tr("Saved papers")} className="w-auto max-w-72" value={saved.some((s) => s.id === paper.id) ? paper.id : ""} onChange={(e) => { const found = saved.find((s) => s.id === e.target.value); if (found) setPaper(found); }}>
            <option value="">{tr("Open a saved paper")}</option>
            {saved.map((s) => <option key={s.id} value={s.id}>{paperName(s)}</option>)}
          </Select>
          {saved.some((s) => s.id === paper.id) && <Button variant="ghost" size="sm" onClick={async () => { if (await confirm({ title: tr("Delete this paper?"), body: tr("The saved paper is removed from all your devices."), action: tr("Delete"), danger: true })) { await db.papers.delete(paper.id); setPaper(blankPaper()); } }}><Trash2 /> {tr("Delete")}</Button>}
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <div className="space-y-4">
          <section className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
            {text("Institution name", "institution")}
            <Field label="Institution logo"><Input type="file" accept="image/*" className="py-2" onChange={(e) => { const file = e.target.files?.[0]; if (file) void imageToDataUrl(file).then((logo) => header({ logo })); }} /></Field>
            {text("Examination title", "title")}
            {text("Class", "klass")}
            <Field label="Subject"><Select value={subjectId} onChange={(e) => chooseSubject(e.target.value)}><option value="">{tr("Choose a subject")}</option>{subjects.map((s) => <option key={s.id} value={s.id}>{nameOf(s)}</option>)}</Select></Field>
            {text("Date", "date", "date")}
            {text("Time allowed (minutes)", "minutes", "number")}
            {text("Passing marks", "passingMarks", "number")}
            {text("Paper code", "code")}
            {text("Footer", "footer")}
            <Field label="Instructions" className="sm:col-span-2"><Textarea value={paper.header.instructions} onChange={(e) => header({ instructions: e.target.value })} /></Field>
            {subjectId && <div className="flex flex-wrap gap-2 sm:col-span-2">{chapters.filter((c) => c.subjectId === subjectId).map((c, i) => <Chip key={c.id} active={chapterIds.includes(c.id)} title={c.title} onClick={() => setChapterIds((list) => (list.includes(c.id) ? list.filter((x) => x !== c.id) : [...list, c.id]))}>{tr("Chapter")} {i + 1}</Chip>)}</div>}
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button onClick={generate}><Wand2 /> {tr("Fill from question bank")}</Button>
              <Button variant="outline" onClick={() => sections((list) => [...list, { id: uid(), title: "Additional Section", marksEach: 2, attempt: 0, answerLines: 0, questions: [] }])}><Plus /> {tr("Add section")}</Button>
              <Button variant="ghost" disabled={!paper.sections.length} onClick={() => sections((list) => buildSections(list.flatMap((s) => s.questions), list.map((s) => ({ ...s, count: s.questions.length, types: [...new Set(s.questions.map((q) => q.type))] }))))}><Shuffle /> {tr("Shuffle questions")}</Button>
            </div>
          </section>
          {paper.sections.map((section) => <SectionEditor key={section.id} section={section} onChange={(next) => sections((list) => list.map((s) => (s.id === next.id ? next : s)))} onReplace={(q) => replace(section.id, q)} onRemove={() => sections((list) => list.filter((s) => s.id !== section.id))} />)}
          {problems.map((p) => <p key={p.title} role="alert" className="rounded-xl bg-gold/15 p-3 text-sm">{tr("{0} needs {1} more questions.", p.title, p.missing)}</p>)}
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Segmented label="Sheet" value={kind} onChange={setKind} options={[{ value: "paper", label: "Question paper" }, { value: "solved", label: "Solved paper" }, { value: "key", label: "Answer Key" }]} />
            <Segmented label="Version" value={version} onChange={setVersion} options={[{ value: "0", label: "A" }, { value: "1", label: "B" }, { value: "2", label: "C" }]} />
            <Button className="ms-auto" disabled={!totalMarks(paper)} onClick={() => setPrinting(true)}><Printer /> {tr("Print or save PDF")}</Button>
          </div>
          <Switch label="Print in colour" checked={color} onChange={setColor} />
          <div className="overflow-x-auto rounded-2xl border bg-white"><PaperPreview paper={shown} kind={kind} color={color} /></div>
        </div>
      </div>
      {printing && createPortal(<div className="print-only hidden"><PaperPreview paper={shown} kind={kind} color={color} /></div>, document.body)}
    </>
  );
}
