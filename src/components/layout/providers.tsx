"use client";

import { MotionConfig } from "framer-motion";
import { ThemeProvider } from "next-themes";
import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";
import { AuthGate } from "@/components/auth/auth-gate";
import { ConfirmHost } from "@/components/ui/confirm";
import { TooltipProvider } from "@/components/ui/tooltip";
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

function Gate({ children }: { children: ReactNode }) {
  useDocumentSettings();
  return <AuthGate>{children}</AuthGate>;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider storageKey="studyverse-theme" attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={250}>
          <Gate>{children}</Gate>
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
