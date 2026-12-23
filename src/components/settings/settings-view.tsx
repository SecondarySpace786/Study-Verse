"use client";

import { useLiveQuery } from "dexie-react-hooks";
import { Bell, BookOpen, Camera, DatabaseBackup, HardDrive, Palette, Trash2, UserRound, type LucideIcon } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { PageHeader } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm";
import { Field, Input, Segmented, Select, Switch } from "@/components/ui/fields";
import { ProgressBar } from "@/components/ui/progress";
import { CUSTOM_COLORS } from "@/data/subjects";
import { cn, formatBytes, percent } from "@/lib/utils";
import { imageToDataUrl } from "@/services/notes";
import { askNotificationPermission } from "@/services/reminders";
import { listFiles, removeLocalPdf } from "@/services/storage";
import { useSettings, type Settings } from "@/stores/settings";

function Section({ id, icon: Icon, title, children }: { id: string; icon: LucideIcon; title: string; children: ReactNode }) {
  return <section id={id} className="card scroll-mt-24 p-5 sm:p-6"><h2 className="mb-5 flex items-center gap-3 text-xl font-bold"><Icon className="size-5 text-accent-text" /> {tr(title)}</h2>{children}</section>;
}

const SECTIONS = [["profile", "Profile"], ["appearance", "Appearance"], ["reading", "Reading"], ["notifications", "Notifications"], ["storage", "Storage"]] as const;

export function SettingsView() {
  const s = useSettings();
  const { theme, setTheme } = useTheme();
  const photo = useRef<HTMLInputElement>(null);
  const text = (key: "name" | "klass" | "board" | "session") => ({ value: s[key], onChange: (e: { target: { value: string } }) => s.set({ [key]: e.target.value } as Partial<Settings>) });

  return (
    <>
      <PageHeader title={tr("Settings")}><Button variant="soft" asChild><Link href="/settings/backup"><DatabaseBackup /> {tr("Data Backup")}</Link></Button></PageHeader>
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label={tr("Settings sections")} className="scroll-thin sticky top-24 flex gap-1 overflow-x-auto max-lg:static lg:flex-col">{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="shrink-0 rounded-xl px-3 py-2 text-sm font-semibold text-ink-soft hover:bg-muted hover:text-ink">{tr(label)}</a>)}</nav>
        <div className="max-w-3xl space-y-6">
          <Section id="profile" icon={UserRound} title={tr("Profile")}>
            <div className="flex flex-col gap-6 sm:flex-row">
              <div className="text-center">
                <button type="button" onClick={() => photo.current?.click()} aria-label={tr("Change photo")} className="group relative mx-auto grid size-24 place-items-center overflow-hidden rounded-full bg-accent text-3xl font-bold text-accent-ink">
                  {/* eslint-disable-next-line @next/next/no-img-element -- stored as a data URL */}
                  {s.photo ? <img src={s.photo} alt="" className="size-full object-cover" /> : (s.name.trim()[0]?.toUpperCase() ?? <UserRound className="size-9" />)}
                  <span className="absolute inset-0 grid place-items-center bg-black/45 opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"><Camera className="size-6" /></span>
                </button>
                {s.photo && <Button variant="ghost" size="sm" className="mt-2" onClick={() => s.set({ photo: "" })}>{tr("Remove")}</Button>}
                <input ref={photo} type="file" accept="image/*" hidden onChange={async (e) => { const file = e.target.files?.[0]; e.target.value = ""; if (!file) return; try { s.set({ photo: await imageToDataUrl(file, 256) }); } catch { toast.error(tr("That picture could not be opened.")); } }} />
              </div>
              <div className="grid grid-cols-1 flex-1 gap-4 sm:grid-cols-2">
                <Field label={tr("Name")}><Input dir="auto" maxLength={60} {...text("name")} /></Field>
                <Field label={tr("Class")}><Input dir="ltr" className="rtl:text-right" {...text("klass")} /></Field>
                <Field label={tr("Board")}><Input dir="ltr" className="rtl:text-right" {...text("board")} /></Field>
                <Field label={tr("Academic session")}><Input dir="ltr" className="rtl:text-right" {...text("session")} /></Field>
                <Field label={tr("Exam start date")} hint={tr("Used by the countdown and the planner")}><Input type="date" value={s.examDate} onChange={(e) => s.set({ examDate: e.target.value })} /></Field>
                <Field label={tr("Daily goal in minutes")}><Input key={s.dailyGoalMinutes} type="number" min={20} max={720} step={10} defaultValue={s.dailyGoalMinutes} onBlur={(e) => s.set({ dailyGoalMinutes: Math.min(720, Math.max(20, Number(e.target.value) || 20)) })} /></Field>
              </div>
            </div>
          </Section>
          <Section id="appearance" icon={Palette} title={tr("Appearance")}>
            <div className="space-y-5">
              <Row label={tr("Theme")}><Segmented label={tr("Theme")} value={theme ?? "system"} onChange={setTheme} options={[{ value: "light", label: tr("Light") }, { value: "dark", label: tr("Dark") }, { value: "system", label: tr("Device") }]} /></Row>
              <Row label={tr("Language")}><Segmented label={tr("Language")} value={s.language} onChange={(language) => s.set({ language })} options={[{ value: "en", label: tr("English") }, { value: "ur", label: "اردو" }]} /></Row>
              <Row label={tr("Accent colour")}><div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={tr("Accent colour")}>{CUSTOM_COLORS.map((c) => <button key={c} type="button" role="radio" aria-checked={s.accent === c} aria-label={tr("Accent {0}", c)} onClick={() => s.set({ accent: c })} style={{ background: c }} className={cn("size-8 rounded-full ring-offset-2 ring-offset-surface transition hover:scale-110", s.accent === c && "ring-2 ring-ink")} />)}</div></Row>
              <Row label={tr("Text size")}><Segmented label={tr("Text size")} value={String(s.fontScale)} onChange={(v) => s.set({ fontScale: Number(v) })} options={[{ value: "0.9", label: tr("Small") }, { value: "1", label: tr("Normal") }, { value: "1.1", label: tr("Large") }, { value: "1.2", label: tr("Largest") }]} /></Row>
              <Row label={tr("Urdu script")}><Segmented label={tr("Urdu script")} value={s.urduFont} onChange={(urduFont) => s.set({ urduFont })} options={[{ value: "nastaliq", label: <span className="font-[family-name:var(--font-nastaliq)]">نستعلیق</span>, title: tr("Nastaliq") }, { value: "naskh", label: <span className="font-[family-name:var(--font-naskh)]">نسخ</span>, title: tr("Naskh") }]} /></Row>
              <Switch label={tr("Compact sidebar")} hint={tr("Show icons only on large screens")} checked={s.sidebarCollapsed} onChange={(sidebarCollapsed) => s.set({ sidebarCollapsed })} />
            </div>
          </Section>
          <Section id="reading" icon={BookOpen} title={tr("Reading")}>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Field label={tr("Open books at")}><Select value={String(s.zoom)} onChange={(e) => s.set({ zoom: Number(e.target.value) ? Number(e.target.value) : (e.target.value as "width" | "page") })}><option value="width">{tr("Fit to width")}</option><option value="page">{tr("Fit to screen")}</option><option value="1.333">100%</option><option value="2">150%</option></Select></Field>
              <Field label={tr("Page layout")}><Select value={s.readerLayout} onChange={(e) => s.set({ readerLayout: e.target.value as Settings["readerLayout"] })}><option value="scroll">{tr("Continuous scrolling")}</option><option value="single">{tr("Single page")}</option><option value="double">{tr("Two pages")}</option></Select></Field>
              <Field label={tr("Page colour")}><Select value={s.readerTheme} onChange={(e) => s.set({ readerTheme: e.target.value as Settings["readerTheme"] })}><option value="normal">{tr("Normal")}</option><option value="comfort">{tr("Eye comfort")}</option><option value="night">{tr("Night")}</option></Select></Field>
            </div>
            <div className="mt-4"><Switch label={tr("Count pages automatically")} hint={tr("A page counts as read after 8 seconds on screen")} checked={s.autoProgress} onChange={(autoProgress) => s.set({ autoProgress })} /></div>
          </Section>
          <Notifications />
          <Storage />
        </div>
      </div>
    </>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm font-semibold">{tr(label)}</span>{children}</div>;
}

function Notifications() {
  const s = useSettings();
  const [permission, setPermission] = useState(() => ("Notification" in window ? Notification.permission : "denied"));
  const allow = async () => {
    const ok = await askNotificationPermission();
    setPermission(ok ? "granted" : "denied");
    if (ok) toast.success(tr("Reminders are on"));
  };
  return (
    <Section id="notifications" icon={Bell} title={tr("Notifications")}>
      <p className="mb-3 text-sm text-ink-soft">{tr("Reminders appear while StudyVerse is open in a tab or as an installed app.")}</p>
      {permission === "default" && <Button className="mb-3" onClick={() => void allow()}><Bell /> {tr("Allow reminders")}</Button>}
      {permission === "denied" && <p className="mb-3 rounded-xl bg-gold/15 p-3 text-sm">{tr("Your browser is blocking notifications for this site. Allow them in the browser’s site settings to use reminders.")}</p>}
      <div className="divide-y">
        <Switch label={tr("Study sessions")} hint={tr("Five minutes before a planned session")} checked={s.remindStudy} onChange={(remindStudy) => s.set({ remindStudy })} />
        <Switch label={tr("Revision")} hint={tr("Once a day when chapters are due")} checked={s.remindRevision} onChange={(remindRevision) => s.set({ remindRevision })} />
        <Switch label={tr("Exams")} hint={tr("From three days before")} checked={s.remindExams} onChange={(remindExams) => s.set({ remindExams })} />
        <Switch label={tr("Focus timer")} hint={tr("When a session or break ends")} checked={s.remindFocus} onChange={(remindFocus) => s.set({ remindFocus })} />
        <Switch label={tr("Timer sound")} checked={s.focusSound} onChange={(focusSound) => s.set({ focusSound })} />
      </div>
    </Section>
  );
}

function Storage() {
  const files = useLiveQuery(listFiles, []);
  const usage = useLiveQuery(async () => {
    const estimate = (await navigator.storage?.estimate?.()) ?? {};
    return { used: estimate.usage ?? 0, quota: estimate.quota ?? 0 };
  }, [files?.length]);
  const remove = async (file: NonNullable<typeof files>[number]) => {
    const ok = await confirm({ title: tr("Remove the PDF of {0}?", file.title), body: file.bundled ? tr("Your notes, highlights and progress stay. The book downloads again when you open it.") : tr("Your notes, highlights and progress stay, but you will need to upload this PDF again to read it."), action: tr("Remove PDF"), danger: true });
    if (!ok) return;
    await removeLocalPdf(file.id);
    toast.success(tr("PDF removed from this device"));
  };
  return (
    <Section id="storage" icon={HardDrive} title={tr("Storage")}>
      {usage && <div className="mb-5"><div className="mb-1.5 flex justify-between text-sm"><span className="font-semibold">{tr("{0} used", formatBytes(usage.used))}</span><span className="text-ink-soft">{tr("{0} available to the browser", formatBytes(usage.quota))}</span></div><ProgressBar label={tr("Storage used")} value={percent(usage.used, usage.quota)} /></div>}
      <h3 className="mb-1 font-bold">{tr("Books on this device")}</h3>
      {files?.length ? <ul className="divide-y">{files.map((f) => <li key={f.id} className="flex items-center gap-3 py-2.5"><span className="min-w-0 flex-1 truncate font-medium">{f.title}</span><span className="text-sm tabular-nums text-ink-soft">{formatBytes(f.size)}</span><Button variant="ghost" size="icon-sm" aria-label={tr("Remove PDF of {0}", f.title)} onClick={() => void remove(f)}><Trash2 /></Button></li>)}</ul> : <p className="text-sm text-ink-soft">{tr("A book is saved here the first time you open it.")}</p>}
    </Section>
  );
}
