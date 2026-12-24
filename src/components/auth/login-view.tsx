"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthCard, FormError } from "@/components/auth/auth-card";
import { GoogleButton } from "@/components/auth/google-button";
import { PasswordField } from "@/components/auth/password-field";
import { rememberEmail } from "@/components/auth/verify-email-view";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { tr } from "@/lib/i18n";
import { safeNext } from "@/lib/routes";
import { signIn, signInWithGoogle } from "@/services/auth-actions";
import { cloudEnabled } from "@/services/supabase";

/** Why a Google or email link came back without signing in. */
const linkError = () => new URLSearchParams(location.hash.slice(1) || location.search).get("error_description") ?? "";

export function LoginView() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"" | "email" | "google">("");
  // The sign-in gate renders this page only in the browser, so the address can be read at once.
  const [error, setError] = useState(() => (cloudEnabled ? linkError() : "Sign-in is not set up. Add the Supabase keys described in docs/SETUP.md."));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy("email");
    setError("");
    const { message, unconfirmed } = await signIn(email, password);
    if (unconfirmed) {
      rememberEmail(email);
      return router.push("/verify-email");
    }
    // On success the gate opens the workspace and leaves this page.
    if (message) {
      setError(message);
      setBusy("");
    }
  };
  const google = async () => {
    setBusy("google");
    const message = await signInWithGoogle(safeNext(new URLSearchParams(location.search).get("next")));
    if (message) {
      setError(message);
      setBusy("");
    }
  };

  return (
    <AuthCard title="Welcome back" subtitle="Sign in to open your own study space." footer={<>{tr("New to StudyVerse?")} <Link href="/register" className="font-bold text-accent-text hover:underline">{tr("Create account")}</Link></>}>
      <FormError message={error} />
      <form onSubmit={submit} className="space-y-4">
        <Field label="Email"><Input type="email" name="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <PasswordField label="Password" name="password" autoComplete="current-password" required value={password} onValue={setPassword} />
        <p className="text-end"><Link href="/forgot-password" className="text-sm font-semibold text-accent-text hover:underline">{tr("Forgot password?")}</Link></p>
        <Button type="submit" size="lg" className="w-full" disabled={!!busy || !cloudEnabled}>{busy === "email" && <LoaderCircle className="animate-spin" />} {tr("Sign in")}</Button>
      </form>
      <GoogleButton busy={busy === "google"} disabled={!!busy || !cloudEnabled} onClick={() => void google()} />
    </AuthCard>
  );
}
