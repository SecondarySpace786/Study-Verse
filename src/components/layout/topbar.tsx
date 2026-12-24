"use client";

import { Languages, Menu as MenuIcon, Moon, Search, Sun, User, Wifi, WifiOff } from "lucide-react";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SyncStatus } from "@/components/sync/sync-status";
import { tr } from "@/lib/i18n";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/tooltip";
import { MOBILE_NAV } from "@/data/nav";
import { useOnline } from "@/hooks/use-online";
import { cn } from "@/lib/utils";
import { useSettings } from "@/stores/settings";
import { useUi } from "@/stores/ui";

export function Topbar() {
  const online = useOnline();
  const { resolvedTheme, setTheme } = useTheme();
  const { language, set, name, photo } = useSettings();
  const { setSearch, setMobileNav } = useUi();
  const dark = resolvedTheme === "dark";
  return (
    <header className="sticky top-0 z-30 border-b bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[96rem] items-center gap-2 px-4 sm:px-6 lg:px-8">
        <Button variant="ghost" size="icon" className="-ms-2 lg:hidden" aria-label={tr("Open menu")} onClick={() => setMobileNav(true)}>
          <MenuIcon className="!size-5" />
        </Button>
        <button
          type="button"
          onClick={() => setSearch(true)}
          className="flex h-10 min-w-0 flex-1 items-center gap-3 rounded-xl border bg-surface px-3.5 text-sm text-ink-soft transition hover:border-ink-faint sm:max-w-md"
        >
          <Search className="size-4 shrink-0" />
          <span className="truncate">{tr("Search everything")}</span>
          <kbd className="ms-auto hidden rounded-md bg-muted px-1.5 py-0.5 font-sans text-xs font-semibold sm:block">{tr("Ctrl K")}</kbd>
        </button>
        <div className="ms-auto flex items-center gap-1">
          <SyncStatus />
          <span role="status" className={cn("hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold md:inline-flex", online ? "text-good" : "bg-gold/20 text-warn")}>
            {online ? <Wifi className="size-3.5" /> : <WifiOff className="size-3.5" />} {tr(online ? "Online" : "Offline")}
          </span>
          <Tooltip label={language === "en" ? "اردو انٹرفیس" : tr("English interface")}>
            <Button variant="ghost" size="icon" aria-label={language === "en" ? tr("Switch to Urdu") : tr("Switch to English")} onClick={() => set({ language: language === "en" ? "ur" : "en" })}>
              <Languages className="!size-4.5" />
            </Button>
          </Tooltip>
          <Tooltip label={dark ? tr("Light mode") : tr("Dark mode")}>
            <Button variant="ghost" size="icon" aria-label={dark ? tr("Switch to light mode") : tr("Switch to dark mode")} onClick={() => setTheme(dark ? "light" : "dark")}>
              {dark ? <Sun className="!size-4.5" /> : <Moon className="!size-4.5" />}
            </Button>
          </Tooltip>
          <Link href="/settings" aria-label={tr("Profile and settings")} className="ms-1 grid size-9 place-items-center overflow-hidden rounded-full bg-accent text-sm font-bold text-accent-ink">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- stored as a data URL
              <img src={photo} alt="" className="size-full object-cover" />
            ) : name ? name.trim()[0]?.toUpperCase() : <User className="size-4" />}
          </Link>
        </div>
      </div>
    </header>
  );
}

export function MobileTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label={tr("Quick navigation")} className="fixed inset-x-0 bottom-0 z-30 border-t bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="mx-auto grid max-w-lg grid-cols-4">
        {MOBILE_NAV.map(({ label, href, icon: Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-[0.7rem] font-semibold text-ink-soft", active && "text-accent-text")}>
                <span className={cn("grid h-7 w-12 place-items-center rounded-full transition", active && "bg-accent/14")}><Icon className="size-5" /></span>
                <span className="max-w-full truncate px-1 leading-tight">{tr(label)}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
