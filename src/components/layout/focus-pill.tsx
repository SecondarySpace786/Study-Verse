"use client";

import { Timer } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { tr } from "@/lib/i18n";
import { formatClock } from "@/lib/dates";
import { useFocus } from "@/stores/focus";

/** Keeps a running timer in sight on every other page. */
export function FocusPill() {
  const { running, remaining, phase } = useFocus();
  const pathname = usePathname();
  if (!running || pathname === "/focus") return null;
  return (
    <Link href="/focus" className="fixed bottom-20 end-4 z-40 flex h-11 animate-pop items-center gap-2 rounded-full bg-rail px-4 font-bold tabular-nums text-white shadow-lift lg:bottom-6 lg:end-6">
      <Timer className="size-4 text-gold" /> {formatClock(remaining)}
      <span className="text-xs font-medium text-rail-ink">{phase === "focus" ? tr("Focus") : tr("Break")}</span>
    </Link>
  );
}
