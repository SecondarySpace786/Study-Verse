"use client";

import { nameOf, tr } from "@/lib/i18n";
import { Field, Select } from "@/components/ui/fields";
import { useChapters, useSubjects } from "@/hooks/use-data";
import type { ID } from "@/types";

export interface Target {
  subjectId?: ID;
  chapterId?: ID;
}

export function TargetPicker({ value, onChange, required, labels = true }: { value: Target; onChange: (target: Target) => void; required?: boolean; labels?: boolean }) {
  const subjects = useSubjects() ?? [];
  const chapters = (useChapters() ?? []).filter((c) => c.subjectId === value.subjectId);
  const subject = (
    <Select aria-label={tr("Subject")} required={required} value={value.subjectId ?? ""} onChange={(e) => onChange({ subjectId: e.target.value || undefined })}>
      <option value="" disabled={required}>{required ? tr("Choose a subject") : tr("No subject")}</option>
      {subjects.map((s) => <option key={s.id} value={s.id}>{nameOf(s)}</option>)}
    </Select>
  );
  const chapter = (
    <Select aria-label={tr("Chapter")} disabled={!chapters.length} value={value.chapterId ?? ""} onChange={(e) => onChange({ ...value, chapterId: e.target.value || undefined })}>
      <option value="">{tr("Whole subject")}</option>
      {chapters.map((c, i) => <option key={c.id} value={c.id}>{i + 1}. {c.title}</option>)}
    </Select>
  );
  return labels ? <><Field label={tr("Subject")}>{subject}</Field><Field label={tr("Chapter")}>{chapter}</Field></> : <>{subject}{chapter}</>;
}
