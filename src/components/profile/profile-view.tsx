"use client";

import Link from "next/link";
import { NameField, PictureEditor } from "@/components/profile/profile-editor";
import { PageHeader } from "@/components/shared/bits";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { useProfile } from "@/hooks/use-profile";
import { tr } from "@/lib/i18n";
import { cloudEnabled } from "@/services/supabase";

export function ProfileView() {
  const { signedIn, email, problem } = useProfile();
  return (
    <>
      <PageHeader title={tr("My Profile")} />
      <section className="card max-w-xl space-y-5 p-5 sm:p-6">
        <PictureEditor />
        <NameField />
        {signedIn && <Field label="Email"><Input readOnly dir="ltr" className="rtl:text-right" value={email} /></Field>}
        {problem && <p className="rounded-xl bg-bad/10 p-3 text-sm">{tr("Your saved profile could not be loaded: {0}", problem)}</p>}
        {!signedIn && cloudEnabled && <Button variant="soft" className="h-auto w-full whitespace-normal py-2 text-center" asChild><Link href="/account">{tr("Sign in to keep your profile on every device")}</Link></Button>}
      </section>
    </>
  );
}
