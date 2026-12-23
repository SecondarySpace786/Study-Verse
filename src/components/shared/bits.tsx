"use client";

import { BookOpenText, GraduationCap, Landmark, Languages, LibraryBig, MoonStar, NotebookText, PenLine, type LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { tr } from "@/lib/i18n";
import { hasUrdu } from "@/lib/text";
import { cn } from "@/lib/utils";
import type { PrepStatus, Subject } from "@/types";

export function subjectStyle(color: string | undefined): CSSProperties {
  return color ? ({ "--sub": color } as CSSProperties) : {};
}

const ICONS: Record<string, LucideIcon> = {
  landmark: Landmark, "graduation-cap": GraduationCap, "book-open-text": BookOpenText, languages: Languages, "moon-star": MoonStar, "pen-line": PenLine, "library-big": LibraryBig,
};

export function SubjectIcon({ subject, className }: { subject: Subject | undefined; className?: string }) {
  const Icon = (subject && ICONS[subject.icon]) || NotebookText;
  return <Icon className={className} aria-hidden />;
}

export function SubjectBadge({ subject, className }: { subject: Subject | undefined; className?: string }) {
  return (
    <span style={subjectStyle(subject?.color)} className={cn("grid size-10 shrink-0 place-items-center rounded-xl bg-sub-soft text-sub-text", className)}>
      <SubjectIcon subject={subject} className="size-1/2" />
    </span>
  );
}

/** Chooses the Urdu face, line height and direction from the text itself. */
export function Text({ children, className, as: Tag = "span" }: { children: string; className?: string; as?: "span" | "p" | "h1" | "h2" | "h3" | "div" }) {
  const urdu = hasUrdu(children) && !/^[\s\d]*[A-Za-z]/.test(children);
  return (
    <Tag dir={urdu ? "rtl" : "auto"} lang={urdu ? "ur" : undefined} className={cn(className, urdu && "urdu")}>
      {children}
    </Tag>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle?: string; children?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
      <div className="min-w-0">
        <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight sm:text-4xl">{tr(title)}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-ink-soft">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function EmptyState({ icon: Icon, title, body, children, compact }: { icon: LucideIcon; title: string; body: string; children?: ReactNode; compact?: boolean }) {
  return (
    <div className={cn("flex flex-col items-center justify-center text-center", compact ? "px-4 py-7" : "card px-6 py-16")}>
      <span className={cn("grid place-items-center rounded-2xl bg-sub-soft text-sub-text", compact ? "size-11" : "size-16")}>
        <Icon className={compact ? "size-5" : "size-7"} aria-hidden />
      </span>
      <h3 className={cn("mt-4 font-bold", compact ? "text-base" : "text-xl")}>{title}</h3>
      <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-soft">{body}</p>
      {children && <div className="mt-5 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}

export function PageSkeleton() {
  return (
    <div role="status" aria-label={tr("Loading")} className="space-y-6">
      <div className="skeleton h-11 w-64" />
      <div className="skeleton h-40 rounded-3xl" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton h-52 rounded-3xl" />
        ))}
      </div>
    </div>
  );
}

export const STATUS_META: Record<PrepStatus, { label: string; dot: string }> = {
  "not-started": { label: "Not started", dot: "bg-ink-faint" },
  "in-progress": { label: "In progress", dot: "bg-[#3f7be8]" },
  completed: { label: "Completed", dot: "bg-good" },
  "needs-revision": { label: "Needs revision", dot: "bg-gold" },
  difficult: { label: "Difficult", dot: "bg-bad" },
  "fully-prepared": { label: "Fully prepared", dot: "bg-good ring-3 ring-good/30" },
};

export function StatusDot({ status }: { status: PrepStatus }) {
  const { label, dot } = STATUS_META[status];
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap text-xs font-semibold text-ink-soft">
      <span className={cn("size-2 rounded-full", dot)} />
      {tr(label)}
    </span>
  );
}
