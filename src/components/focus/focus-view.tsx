"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Check, Expand, Pause, Play, RotateCcw, SkipForward, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { nameOf, tr } from "@/lib/i18n";
import { PageHeader, SubjectBadge, subjectStyle, Text } from "@/components/shared/bits";
import { TargetPicker } from "@/components/shared/target-picker";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Segmented } from "@/components/ui/fields";
import { useChapterMap, useSubjectMap } from "@/hooks/use-data";
import { dayKey, formatClock } from "@/lib/dates";
import { formatDay, formatDuration } from "@/lib/format";
import { db } from "@/lib/db";
import { chapterHref } from "@/lib/links";
import { clamp } from "@/lib/utils";
import { useFocus } from "@/stores/focus";
import { useSettings, type Settings } from "@/stores/settings";

const RADIUS = 140;
const LENGTH = 2 * Math.PI * RADIUS;

export function FocusView() {
  const focus = useFocus();
  const settings = useSettings();
  const subjects = useSubjectMap();
  const chapters = useChapterMap();
  const stage = useRef<HTMLElement>(null);
  const sessions = useLiveQuery(async () => (await db.sessions.where({ kind: "focus" }).toArray()).sort((a, b) => b.startedAt - a.startedAt), []) ?? [];
  const today = sessions.filter((s) => s.day === dayKey());
  const subject = subjects.get(focus.subjectId ?? "");
  const chapter = chapters.get(focus.chapterId ?? "");
  const started = focus.elapsed > 0;
  const isFocus = focus.phase === "focus";
  const setLength = (key: "focusMinutes" | "shortBreak" | "longBreak", value: string) => {
    settings.set({ [key]: clamp(Number(value) || 1, 1, 180) } as Partial<Settings>);
    if (!focus.running && !started) focus.reset();
  };

  return (
    <>
      <PageHeader title={tr("Focus Mode")} />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section ref={stage} style={subjectStyle(subject?.color)} className="flex min-h-[36rem] flex-col items-center justify-center rounded-[1.75rem] bg-rail p-5 text-white">
          <div className="mb-6 text-ink"><Segmented label={tr("Timer type")} value={focus.phase} onChange={focus.setPhase} options={[{ value: "focus", label: tr("Focus") }, { value: "short", label: tr("Short break") }, { value: "long", label: tr("Long break") }]} /></div>
          <div className="relative grid aspect-square w-full max-w-[21rem] place-items-center">
            <svg viewBox="0 0 320 320" className="absolute inset-0 -rotate-90" aria-hidden>
              <circle cx="160" cy="160" r={RADIUS} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth="14" />
              <circle cx="160" cy="160" r={RADIUS} fill="none" stroke={isFocus ? "var(--gold)" : "#46c997"} strokeWidth="14" strokeLinecap="round" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - focus.remaining / Math.max(1, focus.total))} className="transition-[stroke-dashoffset] duration-500 ease-linear" />
            </svg>
            <div className="relative text-center"><p role="timer" aria-label={tr("Time left")} className="font-display text-7xl font-extrabold tabular-nums tracking-tight sm:text-8xl">{formatClock(focus.remaining)}</p><p className="mt-2 text-rail-ink">{isFocus ? tr("Round {0} of 4", (focus.rounds % 4) + 1) : tr("Rest your eyes")}</p></div>
          </div>
          <div className="mt-4 min-h-12 max-w-full text-center">{isFocus && (chapter || subject) && <Text className="block truncate text-lg font-semibold">{chapter?.title ?? nameOf(subject!)}</Text>}</div>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
            <Button variant="ghost" size="icon" className="text-rail-ink hover:bg-white/10 hover:text-white" aria-label={tr("Reset timer")} onClick={focus.reset}><RotateCcw /></Button>
            <Button size="lg" className="min-w-40 bg-gold text-[#191b38]" onClick={focus.running ? focus.pause : focus.start}>{focus.running ? <Pause /> : <Play />} {focus.running ? tr("Pause") : started ? tr("Resume") : tr("Start")}</Button>
            {isFocus ? <Button variant="ghost" size="icon" className="text-rail-ink hover:bg-white/10 hover:text-white" aria-label={tr("Finish now")} title={tr("Finish now")} disabled={!started} onClick={focus.finishEarly}><Check /></Button> : <Button variant="ghost" size="icon" className="text-rail-ink hover:bg-white/10 hover:text-white" aria-label={tr("Skip break")} title={tr("Skip break")} onClick={() => focus.setPhase("focus")}><SkipForward /></Button>}
            <Button variant="ghost" size="icon" className="text-rail-ink hover:bg-white/10 hover:text-white" aria-label={settings.focusSound ? tr("Turn sound off") : tr("Turn sound on")} aria-pressed={settings.focusSound} onClick={() => settings.set({ focusSound: !settings.focusSound })}>{settings.focusSound ? <Volume2 /> : <VolumeX />}</Button>
            <Button variant="ghost" size="icon" className="text-rail-ink hover:bg-white/10 hover:text-white" aria-label={tr("Full screen")} onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : stage.current?.requestFullscreen?.())}><Expand /></Button>
          </div>
        </section>
        <aside className="space-y-5">
          <section className="card space-y-4 p-5"><h2 className="text-lg font-bold">{tr("Study target")}</h2><TargetPicker value={focus} onChange={(t) => focus.setTarget(t.subjectId, t.chapterId)} />{chapter && <Button variant="tint" className="w-full" asChild><Link href={chapterHref(chapter)}>{tr("Open this chapter")}</Link></Button>}</section>
          <section className="card p-5"><h2 className="mb-3 text-lg font-bold">{tr("Minutes")}</h2><div className="grid grid-cols-3 gap-3">{([["focusMinutes", "Focus"], ["shortBreak", "Short"], ["longBreak", "Long"]] as const).map(([key, label]) => <Field key={key} label={tr(label)}><Input key={settings[key]} type="number" min={1} max={180} disabled={focus.running} defaultValue={settings[key]} onBlur={(e) => setLength(key, e.target.value)} /></Field>)}</div><p className="mt-3 text-xs text-ink-soft">{tr("Only running time is counted. Pauses and sleep are left out.")}</p></section>
          <section className="card p-5"><h2 className="text-lg font-bold">{tr("Today")}</h2><dl className="mt-2 flex gap-8"><div><dt className="text-sm text-ink-soft">{tr("Focused")}</dt><dd className="font-display text-2xl font-bold">{formatDuration(today.reduce((sum, s) => sum + s.seconds, 0))}</dd></div><div><dt className="text-sm text-ink-soft">{tr("Finished sessions")}</dt><dd className="font-display text-2xl font-bold">{today.filter((s) => s.completed).length}</dd></div></dl></section>
        </aside>
      </div>
      <section className="mt-6"><h2 className="mb-3 text-xl font-bold">{tr("Session history")}</h2>{sessions.length ? <ul className="card divide-y">{sessions.slice(0, 12).map((s) => <li key={s.id} style={subjectStyle(subjects.get(s.subjectId ?? "")?.color)} className="flex items-center gap-4 px-4 py-3"><SubjectBadge subject={subjects.get(s.subjectId ?? "")} /><Text className="min-w-0 flex-1 truncate font-semibold">{chapters.get(s.chapterId ?? "")?.title ?? (subjects.has(s.subjectId ?? "") ? nameOf(subjects.get(s.subjectId!)!) : tr("No subject"))}</Text><span className="text-sm text-ink-soft">{formatDay(s.day)}</span><span className="w-16 text-end font-bold tabular-nums">{formatDuration(s.seconds)}</span></li>)}</ul> : <p className="card p-5 text-ink-soft">{tr("Finished sessions are listed here.")}</p>}</section>
      {focus.summary && <Dialog open onOpenChange={(open) => !open && focus.closeSummary()} title={tr("Session complete")} footer={<><Button variant="soft" onClick={focus.closeSummary}>{tr("Close")}</Button><Button onClick={() => { focus.closeSummary(); focus.start(); }}><Play /> {isFocus ? tr("Next session") : tr("Start break")}</Button></>}><div className="py-4 text-center"><p className="font-display text-6xl font-extrabold tabular-nums">{formatDuration(focus.summary.seconds)}</p><p className="mt-2 text-ink-soft">{tr("of focused study{0}. You have done {1} today.", subjects.get(focus.summary.subjectId ?? "") && tr(" in {0}", subjects.get(focus.summary.subjectId ?? "")!.name), formatDuration(today.reduce((sum, s) => sum + s.seconds, 0)))}</p></div></Dialog>}
    </>
  );
}
