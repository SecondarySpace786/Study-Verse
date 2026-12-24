"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronsLeft, ChevronsRight, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Dialog } from "radix-ui";
import { tr } from "@/lib/i18n";
import { Logo } from "@/components/layout/logo";
import { Avatar } from "@/components/profile/avatar";
import { useProfile } from "@/hooks/use-profile";
import { Tooltip } from "@/components/ui/tooltip";
import { NAV } from "@/data/nav";
import { cn } from "@/lib/utils";
import { useSettings } from "@/stores/settings";
import { useUi } from "@/stores/ui";

const ACTIVE_PARENT: Record<string, string> = { "/book": "/library", "/quizzes/take": "/quizzes", "/results/view": "/results" };

function SidebarProfile({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const { name, email, avatar } = useProfile();
  return (
    <Link href="/profile" onClick={onNavigate} aria-label={tr("My Profile")} className={cn("mx-3 flex shrink-0 items-center gap-3 rounded-xl p-2 text-rail-ink transition hover:bg-white/7 hover:text-white", collapsed && "justify-center px-0")}>
      <Avatar src={avatar} name={name} className="size-8" />
      {!collapsed && (
        <span className="min-w-0">
          <span dir="auto" className="block truncate text-sm font-semibold">{name || tr("My Profile")}</span>
          {email && <span dir="ltr" className="block truncate text-xs text-rail-ink/60">{email}</span>}
        </span>
      )}
    </Link>
  );
}

function NavList({ collapsed, id, onNavigate }: { collapsed: boolean; id: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const rtl = useSettings((s) => s.language === "ur");
  const current = ACTIVE_PARENT[pathname] ?? pathname;
  return (
    <nav aria-label={tr("Main")} className="scroll-thin flex-1 overflow-y-auto overflow-x-hidden px-3 pb-6 [scrollbar-color:rgb(255_255_255/0.15)_transparent]">
      {NAV.map(({ group, items }) => (
        <section key={group} className="mt-5 first:mt-2">
          {collapsed ? <div className="mx-auto mb-2 h-px w-6 bg-white/12" /> : <h2 className="mb-1 px-3 font-sans text-[0.8rem] font-medium text-rail-ink/60">{tr(group)}</h2>}
          <ul className="space-y-0.5">
            {items.map(({ label, href, icon: Icon }) => {
              const active = current === href;
              return (
                <li key={href}>
                  <Tooltip label={tr(label)} side={rtl ? "left" : "right"} disabled={!collapsed}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      aria-label={collapsed ? tr(label) : undefined}
                      className={cn("relative flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium text-rail-ink transition-colors hover:bg-white/7 hover:text-white focus-visible:outline-gold", collapsed && "justify-center px-0", active && "font-semibold text-white")}
                    >
                      {active && <motion.span layoutId={id} className="absolute inset-0 rounded-xl bg-accent" transition={{ type: "spring", stiffness: 480, damping: 38 }} />}
                      <Icon className="relative size-4.5 shrink-0" aria-hidden />
                      {!collapsed && <span className="relative truncate">{tr(label)}</span>}
                    </Link>
                  </Tooltip>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </nav>
  );
}

export function Sidebar() {
  const collapsed = useSettings((s) => s.sidebarCollapsed);
  const set = useSettings((s) => s.set);
  const rtl = useSettings((s) => s.language === "ur");
  const Icon = collapsed !== rtl ? ChevronsRight : ChevronsLeft;
  return (
    <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col bg-rail transition-[width] duration-300 ease-out lg:flex", collapsed ? "w-19" : "w-64")}>
      <div className={cn("flex h-18 shrink-0 items-center gap-3 px-4", collapsed && "justify-center px-0")}>
        <Logo className="size-9 shrink-0" />
        {!collapsed && <span className="font-display text-xl font-extrabold tracking-tight text-white">StudyVerse</span>}
      </div>
      <NavList collapsed={collapsed} id="rail-active" />
      <SidebarProfile collapsed={collapsed} />
      <button
        type="button"
        onClick={() => set({ sidebarCollapsed: !collapsed })}
        aria-label={collapsed ? tr("Expand sidebar") : tr("Collapse sidebar")}
        className="m-3 flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl text-sm font-medium text-rail-ink/75 transition hover:bg-white/7 hover:text-white"
      >
        <Icon className="size-4.5" /> {!collapsed && tr("Collapse")}
      </button>
    </aside>
  );
}

export function MobileSidebar() {
  const { mobileNav, setMobileNav } = useUi();
  const rtl = useSettings((s) => s.language === "ur");
  return (
    <Dialog.Root open={mobileNav} onOpenChange={setMobileNav}>
      <AnimatePresence>
        {mobileNav && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className="fixed inset-0 z-50 bg-[#0b0d20]/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount aria-describedby={undefined}>
              <motion.div
                className="fixed inset-y-0 start-0 z-50 flex w-[min(19rem,86vw)] flex-col bg-rail lg:hidden"
                initial={{ x: rtl ? "100%" : "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: rtl ? "100%" : "-100%" }}
                transition={{ type: "spring", stiffness: 420, damping: 42 }}
              >
                <div className="flex h-18 shrink-0 items-center gap-3 px-4">
                  <Logo className="size-9" />
                  <Dialog.Title className="flex-1 font-display text-xl font-extrabold text-white">StudyVerse</Dialog.Title>
                  <Dialog.Close aria-label={tr("Close menu")} className="grid size-10 place-items-center rounded-xl text-rail-ink hover:bg-white/10"><X className="size-5" /></Dialog.Close>
                </div>
                <NavList collapsed={false} id="sheet-active" onNavigate={() => setMobileNav(false)} />
                <div className="pb-3"><SidebarProfile collapsed={false} onNavigate={() => setMobileNav(false)} /></div>
              </motion.div>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  );
}
