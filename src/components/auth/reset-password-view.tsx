"use client";

import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AuthCard, FormError } from "@/components/auth/auth-card";
import { NewPasswordFields, useNewPassword } from "@/components/auth/new-password";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n";
import { setPassword } from "@/services/auth-actions";
import { useAuth } from "@/stores/auth";

export function ResetPasswordView() {
  const router = useRouter();
  // Only a reset link may set a password without the current one.
  const fromLink = useAuth((s) => s.recovery && s.status === "in");
  const chosen = useNewPassword();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!chosen.ready) return;
    setBusy(true);
    const message = await setPassword(chosen.password);
    setBusy(false);
    setError(message);
    if (message) return;
    useAuth.getState().set({ recovery: false });
    toast.success(tr("Password changed"));
    router.replace("/dashboard");
  };

  return (
    <AuthCard title="Choose a new password" subtitle="Use one you have not used anywhere else." footer={<Link href="/forgot-password" className="font-bold text-accent-text hover:underline">{tr("Send a new reset link")}</Link>}>
      <FormError message={error} />
      {fromLink ? (
        <form onSubmit={submit} className="space-y-4">
          <NewPasswordFields state={chosen} label="New password" />
          <Button type="submit" size="lg" className="w-full" disabled={busy || !chosen.ready}>{busy && <LoaderCircle className="animate-spin" />} {tr("Change password")}</Button>
        </form>
      ) : (
        <p className="text-sm text-ink-soft">{tr("This page works from the link in your reset email. The link may have expired or been used already.")}</p>
      )}
    </AuthCard>
  );
}
