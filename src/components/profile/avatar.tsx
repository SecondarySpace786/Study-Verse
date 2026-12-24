"use client";

import { User } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function Avatar({ src, name, className }: { src: string; name: string; className?: string }) {
  const [broken, setBroken] = useState("");
  return (
    <span className={cn("grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-accent text-sm font-bold text-accent-ink", className)}>
      {src && broken !== src ? (
        // eslint-disable-next-line @next/next/no-img-element -- a data URL or the sign-in provider's picture
        <img src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(src)} className="size-full object-cover" />
      ) : (
        (name[0]?.toUpperCase() ?? <User className="size-[45%]" />)
      )}
    </span>
  );
}
