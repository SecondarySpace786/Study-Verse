"use client";

import { Archive, FileJson, LoaderCircle, RotateCcw, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { dateLocale, tr } from "@/lib/i18n";
import { PageHeader } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { confirm } from "@/components/ui/confirm";
import { Dialog } from "@/components/ui/dialog";
import { dayKey } from "@/lib/dates";
import { db } from "@/lib/db";
import { cn, saveBlob } from "@/lib/utils";
import { BackupError, exportJson, exportZip, readBackup, restoreBackup, type Backup, type RestoreMode } from "@/services/backup";
import { resetEverything } from "@/services/storage";
import { currentSettings, useSettings } from "@/stores/settings";

const MODES: { value: RestoreMode; label: string; hint: string }[] = [
  { value: "keep-mine", label: "Merge, keep mine", hint: "Adds what is missing. Where both have an item, this device wins." },
  { value: "use-backup", label: "Merge, use backup", hint: "Adds what is missing. Where both have an item, the backup wins." },
  { value: "replace", label: "Replace everything", hint: "Deletes the data on this device, then restores the backup." },
];
const NAMES: [keyof Backup["tables"], string][] = [["books", "Books"], ["chapters", "Chapters"], ["questions", "Questions"], ["notes", "My Notes"], ["annotations", "Highlights and notes"], ["cards", "Flashcards"], ["tests", "Tests & Quizzes"], ["sessions", "Finished sessions"], ["tasks", "Study sessions"]];

export function BackupView() {
  const { lastBackup, set } = useSettings();
  const picker = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [backup, setBackup] = useState<Backup>();
  const [mode, setMode] = useState<RestoreMode>("keep-mine");

  const run = async (label: string, work: () => Promise<void>) => {
    setBusy(label);
    try {
      await work();
    } catch (error) {
      const expected = error instanceof BackupError;
      if (!expected) console.error(error);
      toast.error(expected ? error.message : tr("That did not work. Your current data is unchanged."));
    } finally {
      setBusy("");
    }
  };
  const save = (kind: "json" | "zip") => run(kind, async () => {
    saveBlob(await (kind === "json" ? exportJson : exportZip)(db, currentSettings()), `studyverse-${dayKey()}.${kind === "json" ? "json" : "zip"}`);
    set({ lastBackup: Date.now() });
    toast.success(tr("Backup saved to your downloads"));
  });
  const restore = async () => {
    if (!backup) return;
    if (mode === "replace" && !(await confirm({ title: tr("Replace everything on this device?"), body: tr("All current books, notes, tests and progress are deleted first. This cannot be undone."), action: tr("Replace everything"), danger: true }))) return;
    await run("restore", async () => {
      await restoreBackup(db, backup, mode);
      if (mode !== "keep-mine") set(backup.settings);
      setBackup(undefined);
      toast.success(tr("Backup restored"));
    });
  };
  const reset = async () => {
    if (!(await confirm({ title: tr("Erase all StudyVerse data?"), body: tr("Every uploaded book, note, highlight, test and setting on this device is deleted. Save a backup first if you may need them. This cannot be undone."), action: tr("Erase everything"), danger: true }))) return;
    await run("reset", async () => {
      await resetEverything();
      location.reload();
    });
  };
  const spin = (label: string) => busy === label && <LoaderCircle className="animate-spin" />;

  return (
    <div className="max-w-4xl">
      <PageHeader title={tr("Data Backup")} subtitle={tr("Everything lives only in this browser. Clearing its data removes your work, so keep a copy.")} />
      <p className={cn("mb-5 rounded-2xl p-4 font-medium", lastBackup ? "bg-good/10" : "bg-gold/15")}>{lastBackup ? tr("Last backup: {0}", new Date(lastBackup).toLocaleString(dateLocale(), { dateStyle: "long", timeStyle: "short" })) : tr("You have not made a backup on this device yet.")}</p>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <section className="card flex flex-col p-6"><Archive className="size-7 text-accent-text" /><h2 className="mt-4 text-xl font-bold">{tr("Complete backup")}</h2><p className="mb-5 mt-1 text-sm text-ink-soft">{tr("Study data, PDFs, covers and note attachments in one file. Best for moving to another device.")}</p><Button className="mt-auto self-start" disabled={!!busy} onClick={() => void save("zip")}>{spin("zip")} {tr("Save complete backup")}</Button></section>
        <section className="card flex flex-col p-6"><FileJson className="size-7 text-accent-text" /><h2 className="mt-4 text-xl font-bold">{tr("Study data only")}</h2><p className="mb-5 mt-1 text-sm text-ink-soft">{tr("Notes, progress, questions, tests and settings as a small JSON file, without PDFs or attachments.")}</p><Button variant="soft" className="mt-auto self-start" disabled={!!busy} onClick={() => void save("json")}>{spin("json")} {tr("Save study data")}</Button></section>
        <section className="card flex flex-col p-6"><Upload className="size-7 text-accent-text" /><h2 className="mt-4 text-xl font-bold">{tr("Restore a backup")}</h2><p className="mb-5 mt-1 text-sm text-ink-soft">{tr("The file is checked first. You choose how to combine it before anything changes.")}</p><Button variant="soft" className="mt-auto self-start" disabled={!!busy} onClick={() => picker.current?.click()}>{spin("read")} {tr("Choose backup file")}</Button><input ref={picker} type="file" accept=".json,.zip,application/json,application/zip" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void run("read", async () => setBackup(await readBackup(file))); }} /></section>
        <section className="card flex flex-col p-6"><RotateCcw className="size-7 text-bad" /><h2 className="mt-4 text-xl font-bold">{tr("Start again")}</h2><p className="mb-5 mt-1 text-sm text-ink-soft">{tr("Erase this device and return to the original textbooks.")}</p><Button variant="outline" className="mt-auto self-start text-bad" disabled={!!busy} onClick={() => void reset()}>{spin("reset")} {tr("Erase everything")}</Button></section>
      </div>
      {backup && (
        <Dialog open onOpenChange={(open) => !open && !busy && setBackup(undefined)} title={tr("Restore this backup")} description={backup.createdAt ? tr("Made on {0}", new Date(backup.createdAt).toLocaleString(dateLocale(), { dateStyle: "long", timeStyle: "short" })) : undefined} footer={<><Button variant="soft" disabled={!!busy} onClick={() => setBackup(undefined)}>{tr("Cancel")}</Button><Button variant={mode === "replace" ? "danger" : "primary"} disabled={!!busy} onClick={() => void restore()}>{spin("restore")} {tr("Restore backup")}</Button></>}>
          <p className="mb-4 text-sm text-ink-soft">{NAMES.filter(([k]) => backup.tables[k].length).map(([k, name]) => `${tr(name)}: ${backup.tables[k].length}`).join(tr(", "))}{tr(", ")}{backup.files.length ? `PDF: ${backup.files.length}` : tr("no PDFs")}</p>
          <div role="radiogroup" aria-label={tr("How to restore")} className="space-y-2">{MODES.map((m) => <label key={m.value} className={cn("flex cursor-pointer gap-3 rounded-2xl border p-4", mode === m.value && "border-accent bg-accent/6")}><input type="radio" name="mode" className="mt-1 size-4.5 accent-(--accent)" checked={mode === m.value} onChange={() => setMode(m.value)} /><span><span className="block font-semibold">{tr(m.label)}</span><span className="text-sm text-ink-soft">{tr(m.hint)}</span></span></label>)}</div>
        </Dialog>
      )}
    </div>
  );
}
