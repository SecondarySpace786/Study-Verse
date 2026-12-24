"use client";

import { usePathname, useRouter } from "next/navigation";
import { Fragment, useEffect, type ReactNode } from "react";
import { Logo } from "@/components/layout/logo";
import { ProfileSync } from "@/components/profile/profile-sync";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n";
import { redirectFor, safeNext } from "@/lib/routes";
import { watchSession } from "@/services/session";
import { cloudEnabled } from "@/services/supabase";
import { useAuth } from "@/stores/auth";
import { useSettings } from "@/stores/settings";

/** Renders pages only once it is known who is asking. */
export function AuthGate({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const status = useAuth((s) => s.status);
  const language = useSettings((s) => s.language);
  const settled = status === "in" || status === "out";
  const redirect = settled ? redirectFor(pathname, status === "in") : null;

  useEffect(() => {
    if (!cloudEnabled) return useAuth.getState().set({ status: "out" });
    // A page restored by the Back button may show an account that has since signed out.
    const reload = (event: PageTransitionEvent) => event.persisted && location.reload();
    window.addEventListener("pageshow", reload);
    const stop = watchSession();
    return () => {
      window.removeEventListener("pageshow", reload);
      stop();
    };
  }, []);

  useEffect(() => {
    if (!redirect) return;
    const signedIn = status === "in";
    router.replace(signedIn ? safeNext(new URLSearchParams(location.search).get("next")) : redirectFor(pathname, false, location.search)!);
  }, [redirect, status, pathname, router]);

  return (
    <>
      {(status === "in" || status === "leaving") && <ProfileSync />}
      {status === "blocked" ? (
        <Notice title={tr("Your browser is blocking storage")} body={tr("StudyVerse keeps books and notes on this device. Leave private browsing, free some disk space, then try again.")} />
      ) : !settled || redirect ? (
        <Loading label={status === "restoring" ? tr("Restoring your library") : status === "leaving" ? tr("Signing out") : tr("Opening StudyVerse")} />
      ) : (
        <Fragment key={language}>{children}</Fragment>
      )}
    </>
  );
}

function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="grid min-h-dvh place-content-center justify-items-center gap-4 p-6">
      <Logo className="size-16 animate-pulse" />
      <p className="text-sm text-ink-soft">{label}</p>
    </div>
  );
}

function Notice({ title, body }: { title: string; body: string }) {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div className="max-w-md">
        <Logo className="mx-auto size-14" />
        <h1 className="mt-5 text-2xl font-bold">{title}</h1>
        <p className="mt-2 text-ink-soft">{body}</p>
        <Button className="mt-5" onClick={() => location.reload()}>{tr("Try again")}</Button>
      </div>
    </div>
  );
}
