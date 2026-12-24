"use client";

import { NameField, PictureEditor } from "@/components/profile/profile-editor";
import { PageHeader } from "@/components/shared/bits";
import { Field, Input } from "@/components/ui/fields";
import { useProfile } from "@/hooks/use-profile";
import { tr } from "@/lib/i18n";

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
      </section>
    </>
  );
}
