"use client";

import { Switch as SwitchPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const FIELD = "w-full rounded-xl border bg-surface px-3.5 text-[0.95rem] text-ink outline-none transition placeholder:text-ink-faint hover:border-ink-faint focus:border-accent focus:ring-3 focus:ring-accent/20";

export function Field({ label, hint, children, className }: { label: string; hint?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block", className)}>
      <span className="mb-1.5 block text-sm font-semibold">{tr(label)}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-ink-soft">{tr(hint)}</span>}
    </label>
  );
}

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn(FIELD, "h-11", className)} {...props} />;
}

export function Textarea({ className, dir = "auto", ...props }: ComponentProps<"textarea">) {
  return <textarea dir={dir} className={cn(FIELD, "min-h-24 py-2.5 leading-relaxed [&:dir(rtl)]:font-urdu [&:dir(rtl)]:leading-[2.15]", className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn(FIELD, "h-11 pe-2", className)} {...props} />;
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-4 py-2.5">
      <span>
        <span className="block text-sm font-semibold">{tr(label)}</span>
        {hint && <span className="mt-0.5 block text-xs text-ink-soft">{tr(hint)}</span>}
      </span>
      <SwitchPrimitive.Root checked={checked} onCheckedChange={onChange} className="relative h-6.5 w-11.5 shrink-0 rounded-full bg-ink-faint/50 transition data-[state=checked]:bg-accent">
        <SwitchPrimitive.Thumb className="block size-5 translate-x-0.75 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-5.75 rtl:-translate-x-0.75 rtl:data-[state=checked]:-translate-x-5.75" />
      </SwitchPrimitive.Root>
    </label>
  );
}

export function Segmented<T extends string>({ value, onChange, options, label, className }: { value: T; onChange: (value: T) => void; options: { value: T; label: ReactNode; title?: string }[]; label: string; className?: string }) {
  return (
    <div role="radiogroup" aria-label={tr(label)} className={cn("scroll-thin inline-flex max-w-full gap-1 overflow-x-auto rounded-xl bg-muted p-1", className)}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role="radio"
          title={option.title}
          aria-label={option.title}
          aria-checked={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            "inline-flex h-8.5 flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-semibold text-ink-soft transition hover:text-ink [&_svg]:size-4",
            value === option.value && "bg-raised text-ink shadow-sm",
          )}
        >
          {typeof option.label === "string" ? tr(option.label) : option.label}
        </button>
      ))}
    </div>
  );
}

export function Chip({ active, className, ...props }: ComponentProps<"button"> & { active?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={!!active}
      className={cn("inline-flex h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border bg-surface px-3.5 text-sm font-semibold text-ink-soft transition hover:text-ink [&_svg]:size-4", active && "border-sub bg-sub-soft text-sub-text", className)}
      {...props}
    />
  );
}
