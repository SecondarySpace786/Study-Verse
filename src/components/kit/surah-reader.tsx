"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Brain, CircleCheckBig, Download, Eye, EyeOff, LoaderCircle, WholeWord } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { EmptyState } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Chip, Select } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { db } from "@/lib/db";
import { cn, percent } from "@/lib/utils";
import { downloadSurah, QURAN_SOURCE, TEXTBOOK_SURAHS } from "@/services/quran";
import type { QuranVerse } from "@/types";

const PAGE = 20;

export function SurahReader() {
  const [surahId, setSurahId] = useState(TEXTBOOK_SURAHS[0].id);
  const [page, setPage] = useState(0);
  const [words, setWords] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [progress, setProgress] = useState<number>();
  const surah = TEXTBOOK_SURAHS.find((s) => s.id === surahId)!;
  const verses = useLiveQuery(() => db.verses.where({ surah: surahId }).sortBy("ayah"), [surahId]);
  const info = useLiveQuery(() => db.surahs.get(surahId), [surahId]);
  const memorized = verses?.filter((v) => v.memorized).length ?? 0;
  const pages = Math.ceil(surah.verses / PAGE);

  const download = async () => {
    setProgress(0);
    try {
      await downloadSurah(surah.id, surah.verses, setProgress);
      toast.success(tr("{0} saved for offline study", surah.english));
    } catch (error) {
      console.error(error);
      toast.error(tr("The surah could not be downloaded"), { description: error instanceof Error && error.message.startsWith("Expected") ? error.message : tr("Check your internet connection and try again.") });
    } finally {
      setProgress(undefined);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {TEXTBOOK_SURAHS.map((s) => <Chip key={s.id} active={s.id === surahId} disabled={progress !== undefined} onClick={() => { setSurahId(s.id); setPage(0); }}><span className="font-urdu leading-[1.9]">{s.name}</span></Chip>)}
      </div>
      {verses === undefined ? <div className="skeleton h-60" /> : !verses.length ? (
        <EmptyState icon={Download} title={tr("Download {0}", surah.english)} body={tr("{0} verses with Urdu translation and word meanings from Quran.com. Saved on this device after one download.", surah.verses)}>
          {progress === undefined ? <Button variant="sub" onClick={() => void download()}><Download /> {tr("Download surah")}</Button> : <div className="w-60"><ProgressBar label={tr("Downloading surah")} value={Math.round(progress * 100)} /><p className="mt-2 flex items-center justify-center gap-2 text-sm text-ink-soft"><LoaderCircle className="size-4 animate-spin" /> {Math.round(progress * 100)}%</p></div>}
        </EmptyState>
      ) : (
        <>
          <div className="card flex flex-wrap items-center gap-x-5 gap-y-3 p-4">
            <div className="min-w-48 flex-1"><div className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">{tr("{0} of {1} verses memorised", memorized, surah.verses)}</span><span className="tabular-nums text-ink-soft">{percent(memorized, surah.verses)}%</span></div><ProgressBar label={tr("Verses memorised")} value={percent(memorized, surah.verses)} /></div>
            <Button variant={words ? "tint" : "outline"} size="sm" aria-pressed={words} onClick={() => setWords(!words)}><WholeWord /> {tr("Word meanings")}</Button>
            <Button variant={hidden ? "tint" : "outline"} size="sm" aria-pressed={hidden} onClick={() => setHidden(!hidden)}>{hidden ? <Eye /> : <EyeOff />} {tr("Test my translation")}</Button>
          </div>
          {info?.intro && page === 0 && <details className="card p-4"><summary className="cursor-pointer font-semibold">{tr("About this surah")}</summary><p dir="rtl" lang="ur" className="urdu mt-3 whitespace-pre-line text-lg">{info.intro}</p><p className="mt-3 text-xs text-ink-soft" dir="auto">{info.source}</p></details>}
          <ol className="space-y-4" start={page * PAGE + 1}>{verses.slice(page * PAGE, (page + 1) * PAGE).map((v) => <Verse key={`${v.id}-${hidden}`} verse={v} words={words} hidden={hidden} />)}</ol>
          <nav aria-label={tr("Verse pages")} className="flex items-center justify-center gap-3">
            <Button variant="outline" disabled={page === 0} onClick={() => setPage(page - 1)}>{tr("Previous")}</Button>
            <Select aria-label={tr("Verses shown")} className="w-auto" value={page} onChange={(e) => setPage(Number(e.target.value))}>{Array.from({ length: pages }, (_, i) => <option key={i} value={i}>{tr("Verses {0} to {1}", i * PAGE + 1, Math.min(surah.verses, (i + 1) * PAGE))}</option>)}</Select>
            <Button variant="outline" disabled={page >= pages - 1} onClick={() => setPage(page + 1)}>{tr("Next")}</Button>
          </nav>
          <p className="text-center text-xs text-ink-soft">{tr("{0}. Your exam follows the translation printed in the textbook.", QURAN_SOURCE)}</p>
        </>
      )}
    </div>
  );
}

function Verse({ verse, words, hidden }: { verse: QuranVerse; words: boolean; hidden: boolean }) {
  const [shown, setShown] = useState(!hidden);
  return (
    <li className="card list-none p-4 sm:p-6">
      <div className="mb-2 flex items-center gap-1">
        <span className="me-auto text-sm font-bold tabular-nums text-sub-text">{verse.surah}:{verse.ayah}</span>
        <Button variant="ghost" size="sm" aria-pressed={verse.memorized} className={cn(verse.memorized && "text-good")} onClick={() => void db.verses.update(verse.id, { memorized: !verse.memorized })}><CircleCheckBig /> {tr("Memorised")}</Button>
        <Button variant="ghost" size="sm" aria-pressed={verse.revise} className={cn(verse.revise && "text-warn")} onClick={() => void db.verses.update(verse.id, { revise: !verse.revise })}><Brain /> {tr("Revise")}</Button>
      </div>
      {words ? (
        <div dir="rtl" className="flex flex-wrap gap-x-5 gap-y-3">{verse.words.map((w, i) => <span key={i} className="text-center"><span lang="ar" className="quran block text-2xl sm:text-3xl">{w.text}</span><span lang="ur" className="urdu block text-sm text-ink-soft">{w.meaning}</span></span>)}</div>
      ) : <p dir="rtl" lang="ar" className="quran text-2xl sm:text-3xl">{verse.arabic}</p>}
      <div className="mt-3 border-t pt-3">{shown ? <p dir="rtl" lang="ur" className="urdu text-lg">{verse.translation}</p> : <Button variant="tint" size="sm" onClick={() => setShown(true)}><Eye /> {tr("Show translation")}</Button>}</div>
    </li>
  );
}
