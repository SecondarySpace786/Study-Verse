"use client";

import { nameOf, tr } from "@/lib/i18n";
import { useObjectUrl } from "@/hooks/use-object-url";
import { SubjectIcon, subjectStyle } from "@/components/shared/bits";
import { cn } from "@/lib/utils";
import type { Book, Subject } from "@/types";

/** Shows the original cover, or a drawn one when the book has none yet. */
export function BookCover({ book, subject, className }: { book: Book; subject: Subject | undefined; className?: string }) {
  const blobUrl = useObjectUrl(book.cover);
  const url = blobUrl ?? book.coverUrl;
  return (
    <div style={subjectStyle(book.color ?? subject?.color)} className={cn("relative aspect-[3/4] overflow-hidden rounded-e-lg rounded-s-[3px] bg-sub shadow-[0_1px_1px_rgb(0_0_0/0.15),0_10px_22px_-8px_rgb(10_12_40/0.5)]", className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- covers come from IndexedDB blobs
        <img src={url} alt={tr("Cover of {0}", nameOf(book))} className="size-full object-cover object-top" loading="lazy" draggable={false} />
      ) : (
        <div className="flex size-full flex-col items-center justify-between p-[9%] text-center text-white">
          <span className="text-[clamp(0.6rem,1.2vw,0.75rem)] font-semibold opacity-85">{tr(book.klass.split(" (")[0])}</span>
          <div className="w-full">
            <SubjectIcon subject={subject} className="mx-auto mb-2 size-1/4 min-h-6 opacity-90" />
            <p dir="rtl" className="urdu text-[clamp(0.85rem,1.8vw,1.35rem)]">{book.titleUr || nameOf(book)}</p>
          </div>
          <span className="line-clamp-2 text-[clamp(0.6rem,1.2vw,0.75rem)] font-semibold opacity-85">{nameOf(book)}</span>
        </div>
      )}
      <span className="pointer-events-none absolute inset-y-0 left-0 w-[7%] bg-gradient-to-r from-black/30 via-white/25 to-transparent" />
    </div>
  );
}
