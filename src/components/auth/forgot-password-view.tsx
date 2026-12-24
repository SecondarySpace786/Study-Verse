"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthCard, FormError } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { tr } from "@/lib/i18n";
import { sendPasswordReset } from "@/services/auth-actions";
import { cloudEnabled } from "@/services/supabase";

export function ForgotPasswordView() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const message = await sendPasswordReset(email);
    setBusy(false);
    setError(message);
    setSent(!message);
  };

  return (
    <AuthCard title="Forgot password?" subtitle="We will email you a link to choose a new one." footer={<Link href="/login" className="font-bold text-accent-text hover:underline">{tr("Back to sign in")}</Link>}>
      <FormError message={error} />
      {/* The same reply for every address, so it cannot be used to find out who has an account. */}
      {sent && <p role="status" className="rounded-xl bg-muted p-3 text-sm">{tr("If an account uses this email, a reset link is on its way.")}</p>}
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Button type="submit" size="lg" className="w-full" disabled={busy || !cloudEnabled}>{busy && <LoaderCircle className="animate-spin" />} {tr("Send reset link")}</Button>
      </form>
    </AuthCard>
  );
}
