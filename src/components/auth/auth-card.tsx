import type { ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { tr } from "@/lib/i18n";

/** The frame shared by every page that opens without signing in. */
export function AuthCard({ title, subtitle, children, footer }: { title: string; subtitle: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center bg-[radial-gradient(60rem_40rem_at_50%_-10%,var(--color-muted),transparent)] px-4 py-10">
      <div className="w-full max-w-md animate-pop">
        <div className="mb-6 text-center">
          <Logo className="mx-auto size-14" />
          <p className="mt-2 font-display text-sm font-bold uppercase tracking-widest text-ink-soft">StudyVerse</p>
          <h1 className="mt-4 font-display text-3xl font-bold">{tr(title)}</h1>
          <p className="mt-1.5 text-sm text-ink-soft">{tr(subtitle)}</p>
        </div>
        <div className="card space-y-4 p-5 shadow-lift sm:p-7">{children}</div>
        {footer && <div className="mt-5 text-center text-sm text-ink-soft">{footer}</div>}
      </div>
    </main>
  );
}

export function FormError({ message }: { message: string }) {
  return message ? <p role="alert" className="rounded-xl bg-bad/10 p-3 text-sm font-medium text-bad">{tr(message)}</p> : null;
}
