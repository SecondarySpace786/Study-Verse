"use client";

import { Tooltip as Primitive } from "radix-ui";
import type { ReactNode } from "react";
import { tr } from "@/lib/i18n";

export const TooltipProvider = Primitive.Provider;

export function Tooltip({ label, children, side = "bottom", disabled }: { label: string; children: ReactNode; side?: "top" | "bottom" | "left" | "right"; disabled?: boolean }) {
  if (disabled) return children;
  return (
    <Primitive.Root>
      <Primitive.Trigger asChild>{children}</Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content side={side} sideOffset={8} className="z-[80] animate-fade rounded-lg bg-[#0b0d20] px-2.5 py-1.5 text-xs font-semibold text-white shadow-lift">
          {tr(label)}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
