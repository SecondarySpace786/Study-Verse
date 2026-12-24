"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthCard, FormError } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { tr } from "@/lib/i18n";
import { resendConfirmation } from "@/services/auth-actions";

/** Kept in the tab, not the address bar, so the address never reaches history or logs. */
const KEY = "studyverse-verify-email";
export const rememberEmail = (email: string) => sessionStorage.setItem(KEY, email);

const WAIT_SECONDS = 60;

export function VerifyEmailView() {
  const [email, setEmail] = useState(() => sessionStorage.getItem(KEY) ?? "");
  const [wait, setWait] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!wait) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const resend = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const message = await resendConfirmation(email);
    setBusy(false);
    setError(message);
    if (message) return;
    setWait(WAIT_SECONDS);
    toast.success(tr("Verification email sent"));
  };

  return (
    <AuthCard title="Check your email" subtitle="Open the link we sent you to confirm your account." footer={<Link href="/login" className="font-bold text-accent-text hover:underline">{tr("Back to sign in")}</Link>}>
      <FormError message={error} />
      <form onSubmit={resend} className="space-y-4">
        <Field label="Email" hint="No message? Look in spam, or send it again."><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy || !!wait}>{busy && <LoaderCircle className="animate-spin" />} {wait ? tr("Send again in {0}s", wait) : tr("Resend verification email")}</Button>
      </form>
    </AuthCard>
  );
}
