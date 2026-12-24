"use client";

import { Eye, EyeOff } from "lucide-react";
import { useId, useState, type ComponentProps, type ReactNode } from "react";
import { Input } from "@/components/ui/fields";
import { tr } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type Props = Omit<ComponentProps<"input">, "type" | "value" | "onChange" | "children"> & {
  label: string;
  value: string;
  onValue: (value: string) => void;
  /** Green or red border. Leave undefined until there is something to judge. */
  valid?: boolean;
  children?: ReactNode;
};

export function PasswordField({ label, value, onValue, valid, children, className, ...props }: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);
  const toggle = visible ? tr("Hide password") : tr("Show password");
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{tr(label)}</label>
      <div className="relative" dir="ltr">
        <Input
          id={id}
          type={visible ? "text" : "password"}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          aria-invalid={valid === undefined ? undefined : !valid}
          autoCapitalize="none"
          spellCheck={false}
          className={cn("pe-12", valid === true && "border-good focus:border-good", valid === false && "border-bad focus:border-bad", className)}
          {...props}
        />
        {/* Keeping focus in the input preserves the cursor position. */}
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => setVisible(!visible)} aria-label={toggle} aria-pressed={visible} title={toggle} className="absolute inset-y-0 end-1 my-auto grid size-9 place-items-center rounded-lg text-ink-soft hover:bg-muted hover:text-ink">
          {visible ? <EyeOff className="size-4.5" /> : <Eye className="size-4.5" />}
        </button>
      </div>
      {children}
    </div>
  );
}
