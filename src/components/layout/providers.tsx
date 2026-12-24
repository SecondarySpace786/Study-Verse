"use client";

import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "next-themes";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import { Toaster } from "sonner";
import { tr } from "@/lib/i18n";
import { ConfirmHost } from "@/components/ui/confirm";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Logo } from "@/components/layout/logo";
import { ProfileSync } from "@/components/profile/profile-sync";
import { SyncProvider } from "@/components/sync/sync-provider";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";
import { seedDatabase } from "@/services/seed";
import { importTextbookQuestions } from "@/services/textbook-questions";
import { useSettings } from "@/stores/settings";

function useDocumentSettings() {
  const { accent, fontScale, urduFont, language } = useSettings();
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--accent", accent);
    root.style.setProperty("--font-scale", String(fontScale));
    root.dataset.urdu = urduFont;
    root.lang = language;
    root.dir = language === "ur" ? "rtl" : "ltr";
  }, [accent, fontScale, urduFont, language]);
}

function Boot({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "ready" | "blocked">("loading");
  const language = useSettings((s) => s.language);
  useDocumentSettings();
  useEffect(() => {
    void Promise.resolve(useSettings.persist.rehydrate())
      .then(() => seedDatabase(db))
      .then(() => importTextbookQuestions(db))
      .then(() => setState("ready"))
      .catch((error: unknown) => {
        console.error("StudyVerse could not open its database.", error);
        setState("blocked");
      });
  }, []);

  if (state === "ready") return <Fragment key={language}>{children}</Fragment>;
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      {state === "loading" ? (
        <div role="status" aria-label={tr("Opening StudyVerse")} className="animate-pulse">
          <Logo className="size-16" />
        </div>
      ) : (
        <div className="max-w-md">
          <Logo className="mx-auto size-14" />
          <h1 className="mt-5 text-2xl font-bold">{tr("Your browser is blocking storage")}</h1>
          <p className="mt-2 text-ink-soft">{tr("StudyVerse keeps books and notes on this device. Leave private browsing, free some disk space, then try again.")}</p>
          <Button className="mt-5" onClick={() => location.reload()}>{tr("Try again")}</Button>
        </div>
      )}
    </div>
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider storageKey="studyverse-theme" attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={250}>
          <Boot>
            <SyncProvider />
            <ProfileSync />
            {children}
          </Boot>
          <ConfirmHost />
          <Toaster
            position="bottom-right"
            mobileOffset={{ bottom: 84 }}
            toastOptions={{ classNames: { toast: "!rounded-2xl !border-line !bg-raised !text-ink !shadow-lift !font-sans", description: "!text-ink-soft", actionButton: "!bg-accent !text-accent-ink !rounded-lg" } }}
          />
        </TooltipProvider>
      </MotionConfig>
    </ThemeProvider>
  );
}
