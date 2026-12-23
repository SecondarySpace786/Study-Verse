"use client";

import { CheckCircle2, FileUp, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { tr } from "@/lib/i18n";
import { ProgressBar } from "@/components/ui/progress";
import { cn, formatBytes } from "@/lib/utils";
import { inspectPdf, validatePdf, type InspectedPdf } from "@/services/books";

const STEPS = ["Opening PDF", "Making the cover", "Looking for chapters"];

/** Checks the file and reads its cover, page count and chapters before anything is saved. */
export function PdfDrop({ onReady }: { onReady: (file: File, pdf: InspectedPdf) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<string>();
  const [error, setError] = useState("");
  const [over, setOver] = useState(false);
  const [done, setDone] = useState<{ name: string; size: number }>();

  const take = async (file: File | undefined) => {
    if (!file || step) return;
    setError("");
    setDone(undefined);
    const problem = await validatePdf(file);
    if (problem) return setError(problem);
    try {
      const pdf = await inspectPdf(file, setStep);
      setDone({ name: file.name, size: file.size });
      onReady(file, pdf);
    } catch (reason) {
      const locked = reason instanceof Error && reason.name === "PasswordException";
      setError(locked ? tr("This PDF has a password. Save an unlocked copy and add that.") : tr("This PDF could not be opened. It may be damaged."));
    } finally {
      setStep(undefined);
    }
  };

  return (
    <div>
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void take(e.dataTransfer.files[0]);
        }}
        className={cn("flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed bg-surface px-4 py-7 text-center transition hover:border-accent", over && "border-accent bg-accent/8")}
      >
        {step ? <LoaderCircle className="size-7 animate-spin text-accent-text" /> : done ? <CheckCircle2 className="size-7 text-good" /> : <FileUp className="size-7 text-accent-text" />}
        <span className="max-w-full truncate font-semibold">{step ?? done?.name ?? tr("Drop a PDF here, or choose a file")}</span>
        <span className="text-sm text-ink-soft">{done ? tr("{0}. Choose another file to change it.", formatBytes(done.size)) : tr("Stays on this device")}</span>
        {step && <ProgressBar label={tr("Checking PDF")} value={((STEPS.indexOf(step) + 1) / STEPS.length) * 90} className="mt-1 w-48" />}
      </button>
      <input ref={input} type="file" accept="application/pdf,.pdf" hidden onChange={(e) => { void take(e.target.files?.[0]); e.target.value = ""; }} />
      {error && <p role="alert" className="mt-2 text-sm font-medium text-bad">{error}</p>}
    </div>
  );
}
