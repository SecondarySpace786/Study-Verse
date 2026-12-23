"use client";

import { X } from "lucide-react";
import { Dialog as Primitive } from "radix-ui";
import type { ReactNode } from "react";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  side?: "center" | "end";
}

/** Centred on large screens and a bottom sheet on phones. `side="end"` keeps the page behind visible. */
export function Dialog({ open, onOpenChange, title, description, children, footer, wide, side = "center" }: DialogProps) {
  return (
    <Primitive.Root open={open} onOpenChange={onOpenChange}>
      <Primitive.Portal>
        <Primitive.Overlay className={cn("fixed inset-0 z-50 animate-fade", side === "center" ? "bg-[#0b0d20]/55 backdrop-blur-[3px]" : "bg-[#0b0d20]/25")} />
        <Primitive.Content
          className={cn(
            "fixed z-50 flex max-h-[92dvh] flex-col overflow-hidden border bg-raised shadow-lift max-sm:inset-x-0 max-sm:bottom-0 max-sm:animate-sheet max-sm:rounded-t-3xl",
            side === "center"
              ? "sm:left-1/2 sm:top-1/2 sm:w-[calc(100vw-2rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:animate-pop sm:rounded-3xl"
              : "sm:inset-y-3 sm:end-3 sm:max-h-none sm:w-[26rem] sm:animate-pop sm:rounded-3xl",
            side === "center" && (wide ? "sm:max-w-3xl" : "sm:max-w-lg"),
          )}
          {...(description ? {} : { "aria-describedby": undefined })}
        >
          <header className="flex items-start gap-4 px-5 pt-5 sm:px-6">
            <div className="min-w-0 flex-1">
              <Primitive.Title className="font-display text-xl font-bold">{title}</Primitive.Title>
              {description && <Primitive.Description className="mt-1 text-sm text-ink-soft">{description}</Primitive.Description>}
            </div>
            <Primitive.Close aria-label={tr("Close")} className="grid size-10 shrink-0 place-items-center rounded-xl text-ink-soft transition hover:bg-muted hover:text-ink">
              <X className="size-5" />
            </Primitive.Close>
          </header>
          <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>
          {footer && <footer className="flex flex-wrap justify-end gap-2 border-t bg-surface px-5 py-4 sm:px-6">{footer}</footer>}
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
