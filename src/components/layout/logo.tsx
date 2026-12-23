import { cn } from "@/lib/utils";

/** An open book whose pages form an orbit, with a marigold star above. */
export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={cn("size-10", className)} role="img" aria-label="StudyVerse">
      <rect width="48" height="48" rx="14" fill="#4b3fd1" />
      <path d="M24 21.5c-3.6-3-8.300-3.900-13.500-3.500v15.500c5.200-.400 9.900.500 13.500 3.500z" fill="#fff" />
      <path d="M24 21.500c3.600-3 8.300-3.900 13.500-3.500v15.500c-5.200-.400-9.900.500-13.500 3.500z" fill="#cfcaff" />
      <path d="M24 6.500l1.700 4.300 4.300 1.700-4.300 1.700-1.700 4.300-1.700-4.300-4.300-1.700 4.300-1.700z" fill="#f0a81e" />
    </svg>
  );
}
