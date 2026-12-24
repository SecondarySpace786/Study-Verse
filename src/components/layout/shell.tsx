"use client";

import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { tr } from "@/lib/i18n";
import { isAuthPage } from "@/lib/routes";
import { BackgroundJobs } from "@/components/layout/background-jobs";
import { FocusPill } from "@/components/layout/focus-pill";
import { MobileSidebar, Sidebar } from "@/components/layout/sidebar";
import { MobileTabs, Topbar } from "@/components/layout/topbar";
import { RestoringNotice } from "@/components/sync/restoring-notice";

const CommandPalette = dynamic(() => import("@/components/layout/command-palette").then((m) => m.CommandPalette), { ssr: false });
const Tutor = dynamic(() => import("@/components/tutor/tutor").then((m) => m.Tutor), { ssr: false });
const QuickNote = dynamic(() => import("@/components/notes/quick-note").then((m) => m.QuickNote), { ssr: false });

export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // Sign-in pages have no navigation, search or study tools.
  if (isAuthPage(pathname)) return <>{children}</>;
  const immersive = pathname === "/reader" || pathname === "/quizzes/take";
  const globals = (
    <>
      <BackgroundJobs />
      <CommandPalette />
      <QuickNote />
      <Tutor />
    </>
  );
  if (immersive) return <>{children}{globals}</>;
  return (
    <div className="flex min-h-dvh">
      <a href="#content" className="sr-only z-50 rounded-lg bg-accent px-4 py-2 text-accent-ink focus:not-sr-only focus:fixed focus:start-4 focus:top-4">{tr("Skip to content")}</a>
      <Sidebar />
      <MobileSidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <motion.main
          id="content"
          key={pathname}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.2 }}
          className="mx-auto w-full max-w-[96rem] flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-14 lg:pt-8"
        >
          <RestoringNotice />
          {children}
        </motion.main>
      </div>
      <MobileTabs />
      <FocusPill />
      {globals}
    </div>
  );
}
