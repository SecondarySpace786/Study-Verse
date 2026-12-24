"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthCard, FormError } from "@/components/auth/auth-card";
import { GoogleButton } from "@/components/auth/google-button";
import { NewPasswordFields, useNewPassword } from "@/components/auth/new-password";
import { rememberEmail } from "@/components/auth/verify-email-view";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { tr } from "@/lib/i18n";
import { signInWithGoogle, signUp } from "@/services/auth-actions";
import { cloudEnabled } from "@/services/supabase";

export function RegisterView() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const chosen = useNewPassword();
  const [busy, setBusy] = useState<"" | "email" | "google">("");
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!chosen.ready) return;
    setBusy("email");
    setError("");
    const { message, confirmEmail } = await signUp(fullName.trim(), email, chosen.password);
    if (confirmEmail) {
      rememberEmail(email);
      return router.push("/verify-email");
    }
    if (message) {
      setError(message);
      setBusy("");
    }
  };
  const google = async () => {
    setBusy("google");
    const message = await signInWithGoogle("/dashboard");
    if (message) {
      setError(message);
      setBusy("");
    }
  };

  return (
    <AuthCard title="Create your account" subtitle="Your notes, progress and results stay private to you." footer={<>{tr("Already have an account?")} <Link href="/login" className="font-bold text-accent-text hover:underline">{tr("Sign in")}</Link></>}>
      <FormError message={error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Full name"><Input name="name" required maxLength={60} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} dir="auto" /></Field>
        <Field label="Email"><Input type="email" name="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <NewPasswordFields state={chosen} />
        <Button type="submit" size="lg" className="w-full" disabled={!!busy || !cloudEnabled || !chosen.ready || !fullName.trim() || !email}>{busy === "email" && <LoaderCircle className="animate-spin" />} {tr("Create account")}</Button>
      </form>
      <GoogleButton busy={busy === "google"} disabled={!!busy || !cloudEnabled} onClick={() => void google()} />
    </AuthCard>
  );
}
