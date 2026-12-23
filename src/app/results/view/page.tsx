import type { Metadata } from "next";
import { Suspense } from "react";
import { ResultView } from "@/components/tests/result-view";

export const metadata: Metadata = { title: "Test Result" };

export default function Page() {
  return (
    <Suspense>
      <ResultView />
    </Suspense>
  );
}
