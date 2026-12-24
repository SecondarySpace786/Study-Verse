"use client";

import { LogOut, Settings, UserRound } from "lucide-react";
import Link from "next/link";
import { DropdownMenu } from "radix-ui";
import { signOut } from "@/components/auth/sign-out";
import { Avatar } from "@/components/profile/avatar";
import { useProfile } from "@/hooks/use-profile";
import { tr } from "@/lib/i18n";

const ITEM = "flex cursor-pointer select-none items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium outline-none data-highlighted:bg-muted";

export function ProfileMenu() {
  const { name, email, avatar } = useProfile();
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger aria-label={tr("Profile menu")} className="ms-1 rounded-full">
        <Avatar src={avatar} name={name} />
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align="end" sideOffset={6} collisionPadding={12} className="z-[60] w-64 animate-pop rounded-2xl border bg-raised p-1.5 shadow-lift">
          <div className="flex items-center gap-3 px-3 py-2.5">
            <Avatar src={avatar} name={name} className="size-11" />
            <div className="min-w-0">
              <p dir="auto" className="truncate text-sm font-bold">{name || tr("No name yet")}</p>
              {email && <p dir="ltr" className="truncate text-xs text-ink-soft">{email}</p>}
            </div>
          </div>
          <DropdownMenu.Separator className="mx-2 my-1.5 h-px bg-line" />
          <DropdownMenu.Item asChild className={ITEM}><Link href="/profile"><UserRound className="size-4 opacity-75" /> {tr("My Profile")}</Link></DropdownMenu.Item>
          <DropdownMenu.Item asChild className={ITEM}><Link href="/settings"><Settings className="size-4 opacity-75" /> {tr("Settings")}</Link></DropdownMenu.Item>
          <DropdownMenu.Separator className="mx-2 my-1.5 h-px bg-line" />
          <DropdownMenu.Item className={ITEM} onSelect={() => void signOut()}><LogOut className="size-4 opacity-75" /> {tr("Sign Out")}</DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
