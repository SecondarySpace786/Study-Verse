"use client";

import { Camera } from "lucide-react";
import { useRef } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/profile/avatar";
import { profiles } from "@/components/profile/profile-sync";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/fields";
import { useProfile } from "@/hooks/use-profile";
import { tr } from "@/lib/i18n";
import type { ProfileEdit } from "@/lib/profile";
import { imageToDataUrl } from "@/services/notes";
import { useSettings } from "@/stores/settings";

/** Saves to the account when signed in, otherwise to this device. A null value restores the Google one. */
async function save(signedIn: boolean, changes: ProfileEdit): Promise<void> {
  if (!signedIn) {
    const { custom_name: name, custom_avatar: photo } = changes;
    return useSettings.getState().set({ ...(name !== undefined && { name: name ?? "" }), ...(photo !== undefined && { photo: photo ?? "" }) });
  }
  try {
    await profiles()?.edit(changes);
  } catch {
    toast.error(tr("Your profile could not be saved. Check your connection and try again."));
  }
}

export function PictureEditor() {
  const { signedIn, name, avatar, hasCustomAvatar } = useProfile();
  const input = useRef<HTMLInputElement>(null);
  const pick = async (file: File) => {
    try {
      await save(signedIn, { custom_avatar: await imageToDataUrl(file, 256) });
    } catch {
      toast.error(tr("That picture could not be opened."));
    }
  };
  return (
    <div className="text-center">
      <button type="button" onClick={() => input.current?.click()} aria-label={tr("Change photo")} className="group relative mx-auto block rounded-full">
        <Avatar src={avatar} name={name} className="size-24 text-3xl" />
        <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100"><Camera className="size-6" /></span>
      </button>
      {avatar && <Button variant="ghost" size="sm" className="mt-2" onClick={() => void save(signedIn, { custom_avatar: "" })}>{tr("Remove")}</Button>}
      {hasCustomAvatar && <Button variant="ghost" size="sm" className="mt-2" onClick={() => void save(signedIn, { custom_avatar: null })}>{tr("Use Google picture")}</Button>}
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void pick(file); }} />
    </div>
  );
}

export function NameField() {
  const { signedIn, name } = useProfile();
  // An empty name on an account falls back to the Google name.
  const commit = (value: string) => {
    const next = value.trim();
    if (next !== name) void save(signedIn, { custom_name: next || null });
  };
  return (
    <Field label={tr("Name")}>
      <Input key={name} dir="auto" maxLength={60} defaultValue={name} onBlur={(e) => commit(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
    </Field>
  );
}
