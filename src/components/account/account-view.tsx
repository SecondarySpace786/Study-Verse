"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { NewPasswordFields, useNewPassword } from "@/components/auth/new-password";
import { PasswordField } from "@/components/auth/password-field";
import { signOut } from "@/components/auth/sign-out";
import { Avatar } from "@/components/profile/avatar";
import { PageHeader } from "@/components/shared/bits";
import { SyncDetails } from "@/components/sync/sync-details";
import { Button } from "@/components/ui/button";
import { useProfile } from "@/hooks/use-profile";
import { tr } from "@/lib/i18n";
import { changePassword, hasPassword, setPassword, signOutOtherDevices } from "@/services/auth-actions";
import { useSync } from "@/stores/sync";

export function AccountView() {
  return (
    <>
      <PageHeader title={tr("Account & Sync")} subtitle={tr("Your library stays the same on every device you sign in to.")} />
      <div className="grid max-w-md gap-4">
        <Account />
        <section className="card p-5">
          <h2 className="mb-2 text-lg font-bold">{tr("Synchronisation")}</h2>
          <SyncDetails />
        </section>
        <Password />
      </div>
    </>
  );
}

async function signOutOthers() {
  const message = await signOutOtherDevices();
  if (message) toast.error(tr(message));
  else toast.success(tr("Other devices signed out"));
}

function Account() {
  const email = useSync((s) => s.email);
  const { name, avatar } = useProfile();
  return (
    <section className="card space-y-3 p-5">
      <Link href="/profile" className="flex items-center gap-3">
        <Avatar src={avatar} name={name} className="size-12" />
        <span className="min-w-0">
          <span dir="auto" className="block truncate font-bold">{name || tr("No name yet")}</span>
          <span className="block truncate text-sm text-ink-soft">{tr("Signed in as {0}", email)}</span>
        </span>
      </Link>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void signOut()}>{tr("Sign out")}</Button>
        <Button variant="ghost" onClick={() => void signOutOthers()}>{tr("Sign out other devices")}</Button>
      </div>
    </section>
  );
}

function Password() {
  const email = useSync((s) => s.email);
  const [exists, setExists] = useState<boolean>();
  const [current, setCurrent] = useState("");
  const chosen = useNewPassword();
  const [busy, setBusy] = useState(false);
  useEffect(() => void hasPassword().then(setExists), []);
  if (exists === undefined) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!chosen.ready) return;
    setBusy(true);
    const message = exists ? await changePassword(email ?? "", current, chosen.password) : await setPassword(chosen.password);
    setBusy(false);
    if (message) return void toast.error(tr(message));
    setCurrent("");
    chosen.setPassword("");
    chosen.setConfirm("");
    setExists(true);
    toast.success(tr("Password changed"));
  };

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <h2 className="text-lg font-bold">{exists ? tr("Change password") : tr("Set a password")}</h2>
      {exists && <PasswordField label="Current password" name="current-password" autoComplete="current-password" required value={current} onValue={setCurrent} />}
      <NewPasswordFields state={chosen} label="New password" />
      <Button type="submit" disabled={busy || !chosen.ready || (exists && !current)}>{exists ? tr("Change password") : tr("Set a password")}</Button>
    </form>
  );
}
