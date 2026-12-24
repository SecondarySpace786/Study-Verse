"use client";

import { CloudOff } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { tr } from "@/lib/i18n";
import { Avatar } from "@/components/profile/avatar";
import { useProfile } from "@/hooks/use-profile";
import { EmptyState, PageHeader } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { cloudEnabled, supabase } from "@/services/supabase";
import { useSync } from "@/stores/sync";

async function run(action: Promise<{ error: { message: string } | null }>, success: string) {
  const { error } = await action;
  if (error) toast.error(error.message);
  else toast.success(tr(success));
}

export function AccountView() {
  return (
    <>
      <PageHeader title={tr("Account & Sync")} subtitle={tr("Sign in to keep your library the same on every device.")} />
      {cloudEnabled ? <Account /> : <EmptyState icon={CloudOff} title={tr("Cloud sync is not set up")} body={tr("Add the Supabase keys described in docs/SETUP.md. Until then everything stays on this device.")} />}
    </>
  );
}

function Account() {
  const { email, problem } = useSync();
  const { name, avatar } = useProfile();
  const [recovering, setRecovering] = useState(false);
  useEffect(() => {
    const { data } = supabase().auth.onAuthStateChange((event) => event === "PASSWORD_RECOVERY" && setRecovering(true));
    return () => data.subscription.unsubscribe();
  }, []);

  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />;
  if (!email) return <SignIn />;
  return (
    <section className="card max-w-md space-y-3 p-5">
      <Link href="/profile" className="flex items-center gap-3">
        <Avatar src={avatar} name={name} className="size-12" />
        <span className="min-w-0">
          <span dir="auto" className="block truncate font-bold">{name || tr("No name yet")}</span>
          <span className="block truncate text-sm text-ink-soft">{tr("Signed in as {0}", email)}</span>
        </span>
      </Link>
      {problem && <p className="rounded-xl bg-bad/10 p-3 text-sm">{problem}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void run(supabase().auth.signOut({ scope: "local" }), "Signed out")}>{tr("Sign out")}</Button>
        <Button variant="ghost" onClick={() => void run(supabase().auth.signOut({ scope: "others" }), "Other devices signed out")}>{tr("Sign out other devices")}</Button>
      </div>
    </section>
  );
}

function SignIn() {
  const [creating, setCreating] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const redirectTo = () => `${location.origin}/account`;
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const auth = supabase().auth;
    void (creating ? run(auth.signUp({ email, password, options: { emailRedirectTo: redirectTo() } }), "Check your email to confirm the account") : run(auth.signInWithPassword({ email, password }), "Signed in"));
  };
  return (
    <form onSubmit={submit} className="card max-w-md space-y-4 p-5">
      <Field label="Email"><Input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Field label="Password"><Input type="password" required minLength={8} autoComplete={creating ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <Button type="submit" className="w-full">{creating ? tr("Create account") : tr("Sign in")}</Button>
      <Button variant="outline" className="w-full" onClick={() => void run(supabase().auth.signInWithOAuth({ provider: "google", options: { redirectTo: redirectTo() } }), "Opening Google")}>{tr("Continue with Google")}</Button>
      <div className="flex justify-between">
        <Button variant="ghost" size="sm" onClick={() => setCreating(!creating)}>{creating ? tr("I have an account") : tr("Create account")}</Button>
        <Button variant="ghost" size="sm" disabled={!email} onClick={() => void run(supabase().auth.resetPasswordForEmail(email, { redirectTo: redirectTo() }), "Password reset email sent")}>{tr("Forgot password?")}</Button>
      </div>
    </form>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  return (
    <form className="card max-w-md space-y-4 p-5" onSubmit={(e) => { e.preventDefault(); void run(supabase().auth.updateUser({ password }), "Password changed").then(onDone); }}>
      <Field label="New password"><Input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <Button type="submit">{tr("Change password")}</Button>
    </form>
  );
}
