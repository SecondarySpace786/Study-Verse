"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export function Panel({ title, href, action, children, className }: { title: string; href?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cn("card flex min-w-0 flex-col p-4 sm:p-5", className)}>
      <header className="mb-3 flex min-h-9 items-center justify-between gap-3">
        <h2 className="text-lg font-bold">{tr(title)}</h2>
        {action ?? (href && <Link href={href} className="rounded-lg px-2 py-1 text-sm font-semibold text-accent-text hover:underline">{tr("View all")}</Link>)}
      </header>
      <div className="min-h-0 flex-1">{children}</div>
    </section>
  );
}
