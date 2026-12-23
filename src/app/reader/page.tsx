import type { Metadata } from "next";
import { Suspense } from "react";
import { ReaderView } from "@/components/reader/reader-view";

export const metadata: Metadata = { title: "Reader" };

export default function Page() {
  return (
    <Suspense>
      <ReaderView />
    </Suspense>
  );
}
