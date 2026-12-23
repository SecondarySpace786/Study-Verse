"use client";

import type { LucideIcon } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import type { ReactNode } from "react";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export interface MenuAction {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
  separated?: boolean;
}

export function Menu({ trigger, actions, align = "end" }: { trigger: ReactNode; actions: MenuAction[]; align?: "start" | "end" }) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>{trigger}</DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content align={align} sideOffset={6} collisionPadding={12} className="z-[60] min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) animate-pop rounded-2xl border bg-raised p-1.5 shadow-lift">
          {actions.map(({ label, icon: Icon, onSelect, danger, separated }) => (
            <div key={label}>
              {separated && <DropdownMenu.Separator className="mx-2 my-1.5 h-px bg-line" />}
              <DropdownMenu.Item
                onSelect={onSelect}
                className={cn("flex cursor-pointer select-none items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium outline-none data-highlighted:bg-muted", danger && "text-bad")}
              >
                <Icon className="size-4 opacity-75" /> {tr(label)}
              </DropdownMenu.Item>
            </div>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
